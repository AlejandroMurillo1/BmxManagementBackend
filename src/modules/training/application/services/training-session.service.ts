import { Inject, Injectable } from '@nestjs/common';
import type { Paginated } from '../../../../shared/application/paginated';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { athleteProfileRequired } from '../../../../shared/domain/errors/common.errors';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { IamFacade } from '../../../iam';
import { SessionAttendance } from '../../domain/entities/session-attendance.entity';
import {
  TrainingSession,
  type UpdateTrainingSessionPatch,
} from '../../domain/entities/training-session.entity';
import type { SessionStatus } from '../../domain/enums/session-status.enum';
import type { SessionType } from '../../domain/enums/session-type.enum';
import { TrainingErrors } from '../../domain/errors/training.errors';
import {
  SESSION_ATTENDANCE_REPOSITORY,
  type SessionAttendanceRepository,
} from '../../domain/repositories/session-attendance.repository.interface';
import {
  TRAINING_CYCLE_REPOSITORY,
  type TrainingCycleRepository,
} from '../../domain/repositories/training-cycle.repository.interface';
import {
  type ListTrainingSessionsFilter,
  TRAINING_SESSION_REPOSITORY,
  type TrainingSessionRepository,
} from '../../domain/repositories/training-session.repository.interface';
import { SessionAccessPolicyService } from '../../domain/services/session-access-policy.service';
import { TrainingLoadCalculatorService } from '../../domain/services/training-load-calculator.service';
import type { SessionContext, TrainingActor } from '../training.facade.types';
import type { AttendanceView } from '../views/attendance.view';
import type {
  TrainingSessionDetailView,
  TrainingSessionSummaryView,
} from '../views/training-session.view';

export interface CreateTrainingSessionServiceInput {
  readonly organizationId?: string | null;
  readonly cycleId?: string | null;
  readonly trackId?: string | null;
  readonly title: string;
  readonly sessionType: SessionType;
  readonly scheduledAt: Date;
  readonly durationMinutes?: number | null;
  readonly visibility?: Visibility;
  readonly planNotes?: string | null;
}

export interface UpdateTrainingSessionServiceInput extends UpdateTrainingSessionPatch {
  readonly status?: SessionStatus;
}

export interface ListTrainingSessionsServiceQuery {
  readonly organizationId?: string;
  readonly from?: Date;
  readonly to?: Date;
  readonly status?: SessionStatus;
  readonly limit: number;
  readonly offset: number;
}

@Injectable()
export class TrainingSessionService {
  constructor(
    @Inject(TRAINING_SESSION_REPOSITORY)
    private readonly sessionRepo: TrainingSessionRepository,
    @Inject(TRAINING_CYCLE_REPOSITORY)
    private readonly cycleRepo: TrainingCycleRepository,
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

  async createSession(
    actor: TrainingActor,
    input: CreateTrainingSessionServiceInput,
  ): Promise<TrainingSessionDetailView> {
    const organizationId = input.organizationId ?? null;

    if (organizationId !== null) {
      const isStaff = await this.iamFacade.isStaffOf(actor.userId, organizationId);
      if (!isStaff) {
        throw TrainingErrors.sessionManagementDenied();
      }

      if (input.cycleId !== undefined && input.cycleId !== null) {
        await this.validateCycleScope(input.cycleId, organizationId, actor.userId);
      }

      const session = TrainingSession.createForOrganization(
        {
          organizationId,
          cycleId: input.cycleId,
          trackId: input.trackId,
          title: input.title,
          sessionType: input.sessionType,
          scheduledAt: input.scheduledAt,
          durationMinutes: input.durationMinutes,
          visibility: input.visibility,
          planNotes: input.planNotes,
          createdBy: actor.userId,
        },
        this.clock,
      );

      const activeAthleteIds =
        await this.iamFacade.listActiveAthleteProfileIds(organizationId);
      const attendances = activeAthleteIds.map((athleteId) =>
        SessionAttendance.createPending(session.id, athleteId, this.clock),
      );

      await this.uow.run(async () => {
        await this.sessionRepo.save(session);
        if (attendances.length > 0) {
          await this.attendanceRepo.saveMany(attendances);
        }
      });

      return this.toDetailView(session, attendances);
    }

    if (input.visibility !== undefined && input.visibility !== Visibility.PRIVATE) {
      throw TrainingErrors.autonomousSessionMustBePrivate();
    }

    if (actor.athleteProfileId === null) {
      throw athleteProfileRequired();
    }

    if (input.cycleId !== undefined && input.cycleId !== null) {
      await this.validateCycleScope(input.cycleId, null, actor.userId);
    }

    const session = TrainingSession.createAutonomous(
      {
        cycleId: input.cycleId,
        trackId: input.trackId,
        title: input.title,
        sessionType: input.sessionType,
        scheduledAt: input.scheduledAt,
        durationMinutes: input.durationMinutes,
        planNotes: input.planNotes,
        createdBy: actor.userId,
      },
      this.clock,
    );

    const attendance = SessionAttendance.createAutonomousPresent(
      session.id,
      actor.athleteProfileId,
      actor.userId,
      this.clock,
    );

    await this.uow.run(async () => {
      await this.sessionRepo.save(session);
      await this.attendanceRepo.save(attendance);
    });

    return this.toDetailView(session, [attendance]);
  }

  async getSessionDetailById(
    actor: TrainingActor,
    sessionId: string,
  ): Promise<TrainingSessionDetailView> {
    const session = await this.sessionRepo.findById(sessionId);
    if (!session) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    const rolesInSessionOrg =
      session.organizationId !== null
        ? await this.iamFacade.getActiveRoles(actor.userId, session.organizationId)
        : [];

    const allAttendances = await this.attendanceRepo.listBySession(session.id);
    const ownAttendance =
      actor.athleteProfileId !== null
        ? allAttendances.find((att) => att.athleteId === actor.athleteProfileId) ?? null
        : null;

    const canRead = this.accessPolicy.canRead({
      session,
      viewer: {
        userId: actor.userId,
        athleteProfileId: actor.athleteProfileId,
        rolesInSessionOrg,
        hasAttendance: ownAttendance !== null,
      },
    });

    if (!canRead) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    const canSeeAllAttendances = session.isAutonomous()
      ? session.createdBy === actor.userId
      : this.accessPolicy.isOrgStaff(rolesInSessionOrg);

    const visibleAttendances = canSeeAllAttendances
      ? allAttendances
      : ownAttendance
        ? [ownAttendance]
        : [];

    return this.toDetailView(session, visibleAttendances);
  }

  async listSessions(
    actor: TrainingActor,
    query: ListTrainingSessionsServiceQuery,
  ): Promise<Paginated<TrainingSessionSummaryView>> {
    if (
      query.from !== undefined &&
      query.to !== undefined &&
      query.from.getTime() > query.to.getTime()
    ) {
      throw TrainingErrors.invalidDateRange();
    }

    const filter: ListTrainingSessionsFilter = {
      ...(query.from !== undefined ? { from: query.from } : {}),
      ...(query.to !== undefined ? { to: query.to } : {}),
      ...(query.status !== undefined ? { status: query.status } : {}),
    };
    const page = { limit: query.limit, offset: query.offset };

    if (query.organizationId !== undefined) {
      const roles = await this.iamFacade.getActiveRoles(
        actor.userId,
        query.organizationId,
      );
      if (roles.length === 0) {
        throw TrainingErrors.insufficientOrgRole();
      }

      const isStaff = this.accessPolicy.isOrgStaff(roles);
      const { items, total } = await this.sessionRepo.listForOrganization(
        query.organizationId,
        filter,
        page,
        { isStaff, athleteProfileId: actor.athleteProfileId },
      );

      return {
        items: items.map((s) => s.toSnapshot()),
        total,
        limit: query.limit,
        offset: query.offset,
      };
    }

    const { items, total } = await this.sessionRepo.listForUser(
      actor.userId,
      actor.athleteProfileId,
      filter,
      page,
    );

    return {
      items: items.map((s) => s.toSnapshot()),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async updateSession(
    actor: TrainingActor,
    sessionId: string,
    input: UpdateTrainingSessionServiceInput,
  ): Promise<TrainingSessionDetailView> {
    const session = await this.requireManageableSession(actor, sessionId);

    if (input.cycleId !== undefined && input.cycleId !== null) {
      await this.validateCycleScope(
        input.cycleId,
        session.organizationId,
        actor.userId,
      );
    }

    const { status, ...fieldPatch } = input;
    const hasFieldUpdates = Object.values(fieldPatch).some((v) => v !== undefined);

    if (hasFieldUpdates) {
      session.update(fieldPatch, this.clock);
    }

    if (status !== undefined) {
      session.changeStatus(status, this.clock);
    }

    if (hasFieldUpdates || status !== undefined) {
      await this.sessionRepo.save(session);
    }

    const attendances = await this.attendanceRepo.listBySession(session.id);
    return this.toDetailView(session, attendances);
  }

  async changeSessionStatus(
    actor: TrainingActor,
    sessionId: string,
    status: SessionStatus,
  ): Promise<TrainingSessionDetailView> {
    return this.updateSession(actor, sessionId, { status });
  }

  async findSessionContextById(sessionId: string): Promise<SessionContext | null> {
    const session = await this.sessionRepo.findById(sessionId);
    return session ? this.toSessionContext(session) : null;
  }

  async findSessionContextsByIds(sessionIds: readonly string[]): Promise<SessionContext[]> {
    if (sessionIds.length === 0) {
      return [];
    }

    const sessions = await this.sessionRepo.findByIds(sessionIds);
    return sessions.map((session) => this.toSessionContext(session));
  }

  computeSessionSrpe(
    rpeFatigue: number | null,
    durationMinutes: number | null,
  ): number | null {
    return this.loadCalculator.computeSrpe(rpeFatigue, durationMinutes);
  }

  private async requireManageableSession(
    actor: TrainingActor,
    sessionId: string,
  ): Promise<TrainingSession> {
    const session = await this.sessionRepo.findById(sessionId);
    if (!session) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    if (session.organizationId === null) {
      if (session.createdBy !== actor.userId) {
        throw TrainingErrors.trainingSessionNotFound();
      }
      return session;
    }

    const roles = await this.iamFacade.getActiveRoles(
      actor.userId,
      session.organizationId,
    );
    if (roles.length === 0) {
      throw TrainingErrors.trainingSessionNotFound();
    }

    const canManage = this.accessPolicy.canManage({
      session,
      viewer: { userId: actor.userId, rolesInSessionOrg: roles },
    });
    if (!canManage) {
      throw TrainingErrors.sessionManagementDenied();
    }

    return session;
  }

  private async validateCycleScope(
    cycleId: string,
    expectedOrgId: string | null,
    actorUserId: string,
  ): Promise<void> {
    const cycle = await this.cycleRepo.findById(cycleId);
    if (!cycle) {
      throw TrainingErrors.referencedCycleNotFound();
    }

    if (expectedOrgId !== null) {
      if (cycle.organizationId !== expectedOrgId) {
        throw TrainingErrors.cycleScopeMismatch(
          'Organization session must reference a training cycle from the same organization',
        );
      }
      return;
    }

    if (cycle.organizationId !== null || cycle.createdBy !== actorUserId) {
      throw TrainingErrors.cycleScopeMismatch(
        'Autonomous session must reference a personal training cycle owned by the creator',
      );
    }
  }

  private toDetailView(
    session: TrainingSession,
    attendances: readonly SessionAttendance[],
  ): TrainingSessionDetailView {
    const snap = session.toSnapshot();
    return {
      ...snap,
      attendances: attendances.map((att) =>
        this.toAttendanceView(att, session.durationMinutes),
      ),
    };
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

  private toSessionContext(session: TrainingSession): SessionContext {
    return {
      id: session.id,
      organizationId: session.organizationId,
      cycleId: session.cycleId,
      trackId: session.trackId,
      visibility: session.visibility,
      status: session.status,
      sessionType: session.sessionType,
      scheduledAt: session.scheduledAt,
      durationMinutes: session.durationMinutes,
      createdBy: session.createdBy,
    };
  }
}
