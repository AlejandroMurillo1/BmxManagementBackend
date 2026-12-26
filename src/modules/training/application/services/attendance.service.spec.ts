import type { UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { type IamFacade, MembershipRole } from '../../../iam';
import { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import { RsvpStatus } from '../../domain/enums/rsvp-status.enum';
import { SessionStatus } from '../../domain/enums/session-status.enum';
import type { SessionAttendanceRepository } from '../../domain/repositories/session-attendance.repository.interface';
import type { TrainingSessionRepository } from '../../domain/repositories/training-session.repository.interface';
import { SessionAccessPolicyService } from '../../domain/services/session-access-policy.service';
import { TrainingLoadCalculatorService } from '../../domain/services/training-load-calculator.service';
import {
  anAutonomousSession,
  aSessionAttendance,
  aTrainingSession,
} from '../../testing/training.fixtures';
import { AttendanceService } from './attendance.service';

function setup() {
  const clock = new FixedClock('2026-03-12T18:00:00.000Z');
  const uowRunSpy = jest.fn();
  const uow: UnitOfWork = {
    async run<T>(work: () => Promise<T>): Promise<T> {
      uowRunSpy();
      return work();
    },
  };

  const sessionRepo: jest.Mocked<TrainingSessionRepository> = {
    findById: jest.fn(),
    findByIds: jest.fn(),
    listForOrganization: jest.fn(),
    listForUser: jest.fn(),
    save: jest.fn(),
  };

  const attendanceRepo: jest.Mocked<SessionAttendanceRepository> = {
    findBySessionAndAthlete: jest.fn(),
    listBySession: jest.fn(),
    save: jest.fn(),
    saveMany: jest.fn(),
  };

  const iamFacade: jest.Mocked<
    Pick<
      IamFacade,
      'getActiveRoles' | 'isActiveAthleteOf' | 'listActiveAthleteProfileIds'
    >
  > = {
    getActiveRoles: jest.fn(),
    isActiveAthleteOf: jest.fn(),
    listActiveAthleteProfileIds: jest.fn(),
  };

  const service = new AttendanceService(
    sessionRepo,
    attendanceRepo,
    iamFacade as unknown as IamFacade,
    new SessionAccessPolicyService(),
    new TrainingLoadCalculatorService(),
    uow,
    clock,
  );

  return {
    service,
    sessionRepo,
    attendanceRepo,
    iamFacade,
    uowRunSpy,
    clock,
  };
}

describe('AttendanceService', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';
  const coachActor = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    athleteProfileId: null,
  };
  const athleteActor = {
    userId: '550e8400-e29b-41d4-a716-446655440002',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };

  it('[TR-AS-01] [TR-AS-02] should update existing RSVP or create attendance row on-the-fly for late-joining active athlete on SCHEDULED org session', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade } = setup();
    const session = aTrainingSession({
      organizationId: orgId,
      status: SessionStatus.SCHEDULED,
    });

    // TR-AS-01: existing row
    const existingRow = aSessionAttendance({
      sessionId: session.id,
      athleteId: athleteActor.athleteProfileId,
    });
    sessionRepo.findById.mockResolvedValueOnce(session);
    iamFacade.isActiveAthleteOf.mockResolvedValueOnce(true);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(existingRow);

    const updated = await service.submitAthleteRsvp(athleteActor, session.id, RsvpStatus.GOING);
    expect(updated.rsvpStatus).toBe(RsvpStatus.GOING);
    expect(updated.rsvpAt).not.toBeNull();
    expect(attendanceRepo.save).toHaveBeenCalledTimes(1);

    // TR-AS-02: late-joining active athlete without existing row
    attendanceRepo.save.mockClear();
    sessionRepo.findById.mockResolvedValueOnce(session);
    iamFacade.isActiveAthleteOf.mockResolvedValueOnce(true);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(null);

    const created = await service.submitAthleteRsvp(athleteActor, session.id, RsvpStatus.NOT_GOING);
    expect(created.rsvpStatus).toBe(RsvpStatus.NOT_GOING);
    expect(created.athleteId).toBe(athleteActor.athleteProfileId);
    expect(attendanceRepo.save).toHaveBeenCalledTimes(1);
  });

  it('[TR-AS-03] [TR-AS-04] [TR-AS-05] should reject RSVP on non-SCHEDULED session (409), autonomous session (422), non-participant (403) or missing profile', async () => {
    const { service, sessionRepo, iamFacade } = setup();

    await expect(
      service.submitAthleteRsvp(coachActor, 'ses-1', RsvpStatus.GOING),
    ).rejects.toMatchObject({ code: 'ATHLETE_PROFILE_REQUIRED' });

    // TR-AS-04: autonomous session owned by athlete -> 422 RSVP_NOT_APPLICABLE
    sessionRepo.findById.mockResolvedValueOnce(
      anAutonomousSession({ createdBy: athleteActor.userId }),
    );
    await expect(
      service.submitAthleteRsvp(athleteActor, 'auto-1', RsvpStatus.GOING),
    ).rejects.toMatchObject({ code: 'RSVP_NOT_APPLICABLE' });

    // TR-AS-05: non-member / revoked athlete -> 403 NOT_SESSION_PARTICIPANT
    const orgSession = aTrainingSession({ organizationId: orgId });
    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.isActiveAthleteOf.mockResolvedValueOnce(false);
    await expect(
      service.submitAthleteRsvp(athleteActor, orgSession.id, RsvpStatus.GOING),
    ).rejects.toMatchObject({ code: 'NOT_SESSION_PARTICIPANT' });

    // TR-AS-03: IN_PROGRESS / COMPLETED / CANCELLED -> 409 SESSION_NOT_OPEN_FOR_RSVP
    for (const closedStatus of [
      SessionStatus.IN_PROGRESS,
      SessionStatus.COMPLETED,
      SessionStatus.CANCELLED,
    ]) {
      sessionRepo.findById.mockResolvedValueOnce(
        aTrainingSession({ organizationId: orgId, status: closedStatus }),
      );
      iamFacade.isActiveAthleteOf.mockResolvedValueOnce(true);
      await expect(
        service.submitAthleteRsvp(athleteActor, orgSession.id, RsvpStatus.GOING),
      ).rejects.toMatchObject({ code: 'SESSION_NOT_OPEN_FOR_RSVP' });
    }
  });

  it('[TR-AS-06] [TR-AS-07] should atomically confirm batch attendances in UnitOfWork and reject entire batch if any athlete is not a participant', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade, uowRunSpy } = setup();
    const session = aTrainingSession({
      organizationId: orgId,
      status: SessionStatus.IN_PROGRESS,
    });
    const row1 = aSessionAttendance({ sessionId: session.id, athleteId: 'ath-1' });
    const row2 = aSessionAttendance({
      id: '33000000-0000-4000-8000-000000000002',
      sessionId: session.id,
      athleteId: 'ath-2',
    });

    // TR-AS-07: batch containing non-participant 'ath-outsider' -> 422 NOT_SESSION_PARTICIPANT, 0 writes
    sessionRepo.findById.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    attendanceRepo.listBySession.mockResolvedValueOnce([row1, row2]);
    iamFacade.listActiveAthleteProfileIds.mockResolvedValueOnce(['ath-1', 'ath-2']);

    await expect(
      service.confirmSessionAttendances(coachActor, session.id, [
        { athleteId: 'ath-1', actualStatus: ActualAttendanceStatus.PRESENT },
        { athleteId: 'ath-outsider', actualStatus: ActualAttendanceStatus.ABSENT },
      ]),
    ).rejects.toMatchObject({
      code: 'NOT_SESSION_PARTICIPANT',
      details: { athleteIds: ['ath-outsider'] },
    });
    expect(attendanceRepo.saveMany).not.toHaveBeenCalled();

    // TR-AS-06: valid batch of 3 (2 existing rows + 1 newly-joined active athlete 'ath-3')
    sessionRepo.findById.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    attendanceRepo.listBySession.mockResolvedValueOnce([row1, row2]);
    iamFacade.listActiveAthleteProfileIds.mockResolvedValueOnce([
      'ath-1',
      'ath-2',
      'ath-3',
    ]);

    const views = await service.confirmSessionAttendances(coachActor, session.id, [
      { athleteId: 'ath-1', actualStatus: ActualAttendanceStatus.PRESENT },
      { athleteId: 'ath-2', actualStatus: ActualAttendanceStatus.EXCUSED },
      { athleteId: 'ath-3', actualStatus: ActualAttendanceStatus.ABSENT },
    ]);

    expect(uowRunSpy).toHaveBeenCalledTimes(1);
    expect(attendanceRepo.saveMany).toHaveBeenCalledTimes(1);
    expect(views).toHaveLength(3);
    expect(views.every((v) => v.confirmedBy === coachActor.userId)).toBe(true);
  });

  it('[TR-AS-08] should reject confirmAttendances by ATHLETE (403), on CANCELLED session (409) or on autonomous session (422)', async () => {
    const { service, sessionRepo, iamFacade } = setup();

    // By ATHLETE
    const orgSession = aTrainingSession({ organizationId: orgId });
    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    await expect(
      service.confirmSessionAttendances(athleteActor, orgSession.id, [
        { athleteId: 'ath-1', actualStatus: ActualAttendanceStatus.PRESENT },
      ]),
    ).rejects.toMatchObject({ code: 'SESSION_MANAGEMENT_DENIED' });

    // On CANCELLED session
    sessionRepo.findById.mockResolvedValueOnce(
      aTrainingSession({ organizationId: orgId, status: SessionStatus.CANCELLED }),
    );
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    await expect(
      service.confirmSessionAttendances(coachActor, orgSession.id, [
        { athleteId: 'ath-1', actualStatus: ActualAttendanceStatus.PRESENT },
      ]),
    ).rejects.toMatchObject({ code: 'SESSION_CANCELLED' });

    // On autonomous session
    sessionRepo.findById.mockResolvedValueOnce(
      anAutonomousSession({ createdBy: athleteActor.userId }),
    );
    await expect(
      service.confirmSessionAttendances(athleteActor, 'auto-1', [
        {
          athleteId: athleteActor.athleteProfileId,
          actualStatus: ActualAttendanceStatus.PRESENT,
        },
      ]),
    ).rejects.toMatchObject({ code: 'ATTENDANCE_CONFIRMATION_NOT_APPLICABLE' });
  });

  it('[TR-AS-09] [TR-AS-10] [TR-AS-11] [TR-AS-12] should report and overwrite fatigue when PRESENT (computing sRPE or null) and reject non-PRESENT or CANCELLED', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade } = setup();
    const session60 = aTrainingSession({
      organizationId: orgId,
      durationMinutes: 60,
      status: SessionStatus.COMPLETED,
    });
    const presentRow = aSessionAttendance({
      sessionId: session60.id,
      athleteId: athleteActor.athleteProfileId,
      actualStatus: ActualAttendanceStatus.PRESENT,
      confirmedBy: coachActor.userId,
    });

    // TR-AS-09: RPE 8 * 60 min -> sRPE = 480
    sessionRepo.findById.mockResolvedValueOnce(session60);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(presentRow);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    const firstReport = await service.reportAthleteFatigue(athleteActor, session60.id, {
      rpeFatigue: 8,
      athleteNotes: 'Piernas pesadas',
    });
    expect(firstReport.rpeFatigue).toBe(8);
    expect(firstReport.srpe).toBe(480);

    // TR-AS-12: Re-reporting overwrites previous fatigue (last value wins)
    sessionRepo.findById.mockResolvedValueOnce(session60);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(presentRow);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    const secondReport = await service.reportAthleteFatigue(athleteActor, session60.id, {
      rpeFatigue: 6,
      athleteNotes: 'Mejor tras enfriamiento',
    });
    expect(secondReport.rpeFatigue).toBe(6);
    expect(secondReport.srpe).toBe(360);

    // TR-AS-10: durationMinutes = null -> srpe = null
    const sessionNullDuration = anAutonomousSession({
      createdBy: athleteActor.userId,
      durationMinutes: null,
    });
    const autoRow = aSessionAttendance({
      sessionId: sessionNullDuration.id,
      athleteId: athleteActor.athleteProfileId,
      actualStatus: ActualAttendanceStatus.PRESENT,
      confirmedBy: athleteActor.userId,
    });
    sessionRepo.findById.mockResolvedValueOnce(sessionNullDuration);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(autoRow);
    const nullSrpeView = await service.reportAthleteFatigue(
      athleteActor,
      sessionNullDuration.id,
      { rpeFatigue: 7 },
    );
    expect(nullSrpeView.rpeFatigue).toBe(7);
    expect(nullSrpeView.srpe).toBeNull();

    // TR-AS-11: missing row or non-PRESENT row -> 422 ATTENDANCE_NOT_PRESENT
    sessionRepo.findById.mockResolvedValueOnce(session60);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(null);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    await expect(
      service.reportAthleteFatigue(athleteActor, session60.id, { rpeFatigue: 7 }),
    ).rejects.toMatchObject({ code: 'ATTENDANCE_NOT_PRESENT' });

    const excusedRow = aSessionAttendance({
      sessionId: session60.id,
      athleteId: athleteActor.athleteProfileId,
      actualStatus: ActualAttendanceStatus.EXCUSED,
      confirmedBy: coachActor.userId,
    });
    sessionRepo.findById.mockResolvedValueOnce(session60);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(excusedRow);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    await expect(
      service.reportAthleteFatigue(athleteActor, session60.id, { rpeFatigue: 7 }),
    ).rejects.toMatchObject({ code: 'ATTENDANCE_NOT_PRESENT' });

    // CANCELLED session -> 409 SESSION_CANCELLED
    sessionRepo.findById.mockResolvedValueOnce(
      aTrainingSession({ organizationId: orgId, status: SessionStatus.CANCELLED }),
    );
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(presentRow);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    await expect(
      service.reportAthleteFatigue(athleteActor, session60.id, { rpeFatigue: 7 }),
    ).rejects.toMatchObject({ code: 'SESSION_CANCELLED' });
  });

  it('[TR-AS-13] should enforce 404 TRAINING_SESSION_NOT_FOUND anti-enumeration across rsvp, confirmAttendances and reportFatigue', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade } = setup();
    const foreignAuto = anAutonomousSession({ createdBy: 'other-user' });
    const orgSession = aTrainingSession({ organizationId: orgId });

    // Missing session across all 3 methods
    sessionRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.submitAthleteRsvp(athleteActor, 'missing', RsvpStatus.GOING),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    sessionRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.confirmSessionAttendances(coachActor, 'missing', []),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    await expect(
      service.reportAthleteFatigue(coachActor, 'any', { rpeFatigue: 7 }),
    ).rejects.toMatchObject({ code: 'ATHLETE_PROFILE_REQUIRED' });

    sessionRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.reportAthleteFatigue(athleteActor, 'missing', { rpeFatigue: 7 }),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    // Foreign autonomous session across all 3 methods -> 404
    sessionRepo.findById.mockResolvedValueOnce(foreignAuto);
    await expect(
      service.submitAthleteRsvp(athleteActor, foreignAuto.id, RsvpStatus.GOING),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    sessionRepo.findById.mockResolvedValueOnce(foreignAuto);
    await expect(
      service.confirmSessionAttendances(coachActor, foreignAuto.id, []),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    sessionRepo.findById.mockResolvedValueOnce(foreignAuto);
    await expect(
      service.reportAthleteFatigue(athleteActor, foreignAuto.id, { rpeFatigue: 7 }),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    // Non-member on org session -> 404
    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    await expect(
      service.confirmSessionAttendances(coachActor, orgSession.id, []),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    attendanceRepo.findBySessionAndAthlete.mockResolvedValueOnce(null);
    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    await expect(
      service.reportAthleteFatigue(athleteActor, orgSession.id, { rpeFatigue: 7 }),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });
  });
});
