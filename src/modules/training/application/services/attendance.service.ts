import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { athleteProfileRequired } from '../../../../shared/domain/errors/common.errors';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { IamFacade } from '../../../iam';
import { SessionAttendance } from '../../domain/entities/session-attendance.entity';
import type { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import type { RsvpStatus } from '../../domain/enums/rsvp-status.enum';
import { SessionStatus } from '../../domain/enums/session-status.enum';
import { TrainingErrors } from '../../domain/errors/training.errors';
import {
  SESSION_ATTENDANCE_REPOSITORY,
  type SessionAttendanceRepository,
} from '../../domain/repositories/session-attendance.repository.interface';
import {
  TRAINING_SESSION_REPOSITORY,
  type TrainingSessionRepository,
} from '../../domain/repositories/training-session.repository.interface';
import { SessionAccessPolicyService } from '../../domain/services/session-access-policy.service';
import { TrainingLoadCalculatorService } from '../../domain/services/training-load-calculator.service';
import type { TrainingActor } from '../training.facade.types';
import type { AttendanceView } from '../views/attendance.view';

export interface ConfirmAttendanceItem {
  readonly athleteId: string;
  readonly actualStatus: ActualAttendanceStatus;
}

export interface ReportFatigueInput {
  readonly rpeFatigue: number;
  readonly athleteNotes?: string | null;
}

@Injectable()
export class AttendanceService {
  constructor(
    @Inject(TRAINING_SESSION_REPOSITORY)
    private readonly sessionRepo: TrainingSessionRepository,
    @Inject(SESSION_ATTENDANCE_REPOSITORY)
    private readonly attendanceRepo: SessionAttendanceRepository,
    private readonly iamFacade: IamFacade,
    private readonly accessPolicy: SessionAccessPolicyService,
    private readonly loadCalculator: TrainingLoadCalculatorService,
    @Inject(UNIT_OF_WORK)
    private readonly uow: UnitOfWork,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async submitAthleteRsvp(
    actor: TrainingActor,
    sessionId: string,
    rsvpStatus: RsvpStatus.GOING | RsvpStatus.NOT_GOING,
  ): Promise<AttendanceView> {
    if (actor.athleteProfileId === null) {
      throw athleteProfileRequired();
    }

    const session = await this.sessionRepo.findById(sessionId);
    if (!session) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    if (session.organizationId === null) {
      if (session.createdBy !== actor.userId) {
        throw TrainingErrors.trainingSessionNotFound();
      }
      throw TrainingErrors.rsvpNotApplicable();
    }

    const isActiveAthlete = await this.iamFacade.isActiveAthleteOf(
      actor.athleteProfileId,
      session.organizationId,
    );
    if (!isActiveAthlete) {
      throw TrainingErrors.notSessionParticipantForbidden();
    }

    if (session.status !== SessionStatus.SCHEDULED) {
      throw TrainingErrors.sessionNotOpenForRsvp();
    }

    const existing = await this.attendanceRepo.findBySessionAndAthlete(
      session.id,
      actor.athleteProfileId,
    );

    if (session.visibility === Visibility.PRIVATE && existing === null) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    const attendance =
      existing ??
      SessionAttendance.createPending(
        session.id,
        actor.athleteProfileId,
        this.clock,
      );

    attendance.recordRsvp(rsvpStatus, this.clock);
    await this.attendanceRepo.save(attendance);
    return this.toAttendanceView(attendance, session.durationMinutes);
  }

  async confirmSessionAttendances(
    actor: TrainingActor,
    sessionId: string,
    items: readonly ConfirmAttendanceItem[],
  ): Promise<AttendanceView[]> {
    const session = await this.sessionRepo.findById(sessionId);
    if (!session) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    if (session.organizationId === null) {
      if (session.createdBy !== actor.userId) {
        throw TrainingErrors.trainingSessionNotFound();
      }
      throw TrainingErrors.attendanceConfirmationNotApplicable();
    }

    const roles = await this.iamFacade.getActiveRoles(
      actor.userId,
      session.organizationId,
    );
    if (roles.length === 0) {
      throw TrainingErrors.trainingSessionNotFound();
    }
    if (!this.accessPolicy.isOrgStaff(roles)) {
      throw TrainingErrors.sessionManagementDenied();
    }

    if (session.status === SessionStatus.CANCELLED) {
      throw TrainingErrors.sessionCancelled();
    }

    const existingRows = await this.attendanceRepo.listBySession(session.id);
    const existingByAthleteId = new Map(
      existingRows.map((row) => [row.athleteId, row]),
    );

    const activeAthleteIds = new Set(
      await this.iamFacade.listActiveAthleteProfileIds(session.organizationId),
    );

    const invalidAthleteIds = items
      .map((item) => item.athleteId)
      .filter(
        (athleteId) =>
          !existingByAthleteId.has(athleteId) && !activeAthleteIds.has(athleteId),
      );

    if (invalidAthleteIds.length > 0) {
      throw TrainingErrors.invalidSessionParticipants(invalidAthleteIds);
    }

    const rowsToSave: SessionAttendance[] = [];
    for (const item of items) {
      const attendance =
        existingByAthleteId.get(item.athleteId) ??
        SessionAttendance.createPending(session.id, item.athleteId, this.clock);
      attendance.confirmActualAttendance(item.actualStatus, actor.userId, this.clock);
      existingByAthleteId.set(item.athleteId, attendance);
      rowsToSave.push(attendance);
    }

    await this.uow.run(async () => {
      await this.attendanceRepo.saveMany(rowsToSave);
    });

    return Array.from(existingByAthleteId.values())
      .sort((a, b) => a.athleteId.localeCompare(b.athleteId))
      .map((att) => this.toAttendanceView(att, session.durationMinutes));
  }

  async reportAthleteFatigue(
    actor: TrainingActor,
    sessionId: string,
    input: ReportFatigueInput,
  ): Promise<AttendanceView> {
    if (actor.athleteProfileId === null) {
      throw athleteProfileRequired();
    }

    const session = await this.sessionRepo.findById(sessionId);
    if (!session) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    if (session.organizationId === null && session.createdBy !== actor.userId) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    const attendance = await this.attendanceRepo.findBySessionAndAthlete(
      session.id,
      actor.athleteProfileId,
    );

    if (session.organizationId !== null) {
      const roles = await this.iamFacade.getActiveRoles(
        actor.userId,
        session.organizationId,
      );
      if (roles.length === 0 && attendance === null) {
        throw TrainingErrors.trainingSessionNotFound();
      }
    }

    if (session.status === SessionStatus.CANCELLED) {
      throw TrainingErrors.sessionCancelled();
    }

    if (!attendance) {
      throw TrainingErrors.attendanceNotPresent();
    }

    attendance.recordPerceivedFatigue(
      input.rpeFatigue,
      input.athleteNotes ?? null,
      this.clock,
    );
    await this.attendanceRepo.save(attendance);
    return this.toAttendanceView(attendance, session.durationMinutes);
  }

  private toAttendanceView(
    attendance: SessionAttendance,
    durationMinutes: number | null,
  ): AttendanceView {
    const snap = attendance.toSnapshot();
    return {
      ...snap,
      srpe: this.loadCalculator.computeSrpe(snap.rpeFatigue, durationMinutes),
    };
  }
}
