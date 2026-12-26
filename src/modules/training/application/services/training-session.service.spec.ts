import type { UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { type IamFacade, MembershipRole } from '../../../iam';
import { ActualAttendanceStatus } from '../../domain/enums/actual-attendance-status.enum';
import { RsvpStatus } from '../../domain/enums/rsvp-status.enum';
import { SessionStatus } from '../../domain/enums/session-status.enum';
import { SessionType } from '../../domain/enums/session-type.enum';
import type { SessionAttendanceRepository } from '../../domain/repositories/session-attendance.repository.interface';
import type { TrainingCycleRepository } from '../../domain/repositories/training-cycle.repository.interface';
import type { TrainingSessionRepository } from '../../domain/repositories/training-session.repository.interface';
import { SessionAccessPolicyService } from '../../domain/services/session-access-policy.service';
import { TrainingLoadCalculatorService } from '../../domain/services/training-load-calculator.service';
import {
  anAutonomousSession,
  aSessionAttendance,
  aTrainingCycle,
  aTrainingSession,
} from '../../testing/training.fixtures';
import { TrainingSessionService } from './training-session.service';

function setup() {
  const clock = new FixedClock('2026-03-10T10:00:00.000Z');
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

  const cycleRepo: jest.Mocked<TrainingCycleRepository> = {
    findById: jest.fn(),
    listByOrganization: jest.fn(),
    listPersonal: jest.fn(),
    save: jest.fn(),
  };

  const attendanceRepo: jest.Mocked<SessionAttendanceRepository> = {
    findBySessionAndAthlete: jest.fn(),
    listBySession: jest.fn(),
    save: jest.fn(),
    saveMany: jest.fn(),
  };

  const iamFacade: jest.Mocked<
    Pick<IamFacade, 'isStaffOf' | 'getActiveRoles' | 'listActiveAthleteProfileIds'>
  > = {
    isStaffOf: jest.fn(),
    getActiveRoles: jest.fn(),
    listActiveAthleteProfileIds: jest.fn(),
  };

  const service = new TrainingSessionService(
    sessionRepo,
    cycleRepo,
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
    cycleRepo,
    attendanceRepo,
    iamFacade,
    uowRunSpy,
    clock,
  };
}

describe('TrainingSessionService', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';
  const coachActor = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    athleteProfileId: null,
  };
  const athleteActor = {
    userId: '550e8400-e29b-41d4-a716-446655440002',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };
  const scheduledAt = new Date('2026-03-15T15:00:00.000Z');

  it('[TR-SS-01] should create org session and PENDING attendances for all active athletes in UnitOfWork', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade, uowRunSpy } = setup();
    iamFacade.isStaffOf.mockResolvedValue(true);
    iamFacade.listActiveAthleteProfileIds.mockResolvedValue(['ath-1', 'ath-2', 'ath-3']);

    const detail = await service.createSession(coachActor, {
      organizationId: orgId,
      title: 'Partidor Club',
      sessionType: SessionType.GATE_START,
      scheduledAt,
      durationMinutes: 60,
    });

    expect(uowRunSpy).toHaveBeenCalledTimes(1);
    expect(sessionRepo.save).toHaveBeenCalledTimes(1);
    expect(attendanceRepo.saveMany).toHaveBeenCalledTimes(1);
    expect(detail.visibility).toBe(Visibility.ORGANIZATION);
    expect(detail.attendances).toHaveLength(3);
    expect(detail.attendances.every((a) => a.rsvpStatus === RsvpStatus.PENDING)).toBe(
      true,
    );
  });

  it('[TR-SS-02] should create org session with 0 attendances without calling saveMany when org has no active athletes', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade } = setup();
    iamFacade.isStaffOf.mockResolvedValue(true);
    iamFacade.listActiveAthleteProfileIds.mockResolvedValue([]);

    const detail = await service.createSession(coachActor, {
      organizationId: orgId,
      title: 'Sesión Vacía',
      sessionType: SessionType.TRACK,
      scheduledAt,
    });

    expect(sessionRepo.save).toHaveBeenCalledTimes(1);
    expect(attendanceRepo.saveMany).not.toHaveBeenCalled();
    expect(detail.attendances).toEqual([]);
  });

  it('[TR-SS-03] should deny ATHLETE from creating an organization session with SESSION_MANAGEMENT_DENIED', async () => {
    const { service, iamFacade } = setup();
    iamFacade.isStaffOf.mockResolvedValue(false);

    await expect(
      service.createSession(athleteActor, {
        organizationId: orgId,
        title: 'No Permitida',
        sessionType: SessionType.TRACK,
        scheduledAt,
      }),
    ).rejects.toMatchObject({ code: 'SESSION_MANAGEMENT_DENIED' });
  });

  it('[TR-SS-04] [TR-SS-05] [TR-SS-06] should create autonomous PRIVATE session + PRESENT attendance in UnitOfWork, and enforce PRIVATE visibility and athleteProfile', async () => {
    const { service, sessionRepo, attendanceRepo, uowRunSpy } = setup();

    // TR-SS-05: autonomous with ORGANIZATION visibility
    await expect(
      service.createSession(athleteActor, {
        title: 'Bad Auto',
        sessionType: SessionType.SPRINTS,
        scheduledAt,
        visibility: Visibility.ORGANIZATION,
      }),
    ).rejects.toMatchObject({ code: 'AUTONOMOUS_SESSION_MUST_BE_PRIVATE' });

    // TR-SS-06: autonomous without athleteProfile
    await expect(
      service.createSession(coachActor, {
        title: 'No Profile Auto',
        sessionType: SessionType.SPRINTS,
        scheduledAt,
      }),
    ).rejects.toMatchObject({ code: 'ATHLETE_PROFILE_REQUIRED' });

    // TR-SS-04: valid autonomous session
    const detail = await service.createSession(athleteActor, {
      title: 'Sprints Autónomos',
      sessionType: SessionType.SPRINTS,
      scheduledAt,
      durationMinutes: 45,
    });

    expect(uowRunSpy).toHaveBeenCalledTimes(1);
    expect(sessionRepo.save).toHaveBeenCalledTimes(1);
    expect(attendanceRepo.save).toHaveBeenCalledTimes(1);
    expect(detail.organizationId).toBeNull();
    expect(detail.visibility).toBe(Visibility.PRIVATE);
    expect(detail.attendances).toHaveLength(1);
    expect(detail.attendances[0]).toMatchObject({
      athleteId: athleteActor.athleteProfileId,
      rsvpStatus: RsvpStatus.GOING,
      actualStatus: ActualAttendanceStatus.PRESENT,
      confirmedBy: athleteActor.userId,
    });
  });

  it('[TR-SS-07] [TR-SS-08] should validate cycle existence (TRAINING_CYCLE_NOT_FOUND 422) and scope matching (CYCLE_SCOPE_MISMATCH 422)', async () => {
    const { service, cycleRepo, iamFacade } = setup();
    iamFacade.isStaffOf.mockResolvedValue(true);
    iamFacade.listActiveAthleteProfileIds.mockResolvedValue([]);

    // TR-SS-08: missing cycle
    cycleRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.createSession(coachActor, {
        organizationId: orgId,
        cycleId: 'missing-cycle',
        title: 'With Missing Cycle',
        sessionType: SessionType.TRACK,
        scheduledAt,
      }),
    ).rejects.toMatchObject({ code: 'TRAINING_CYCLE_NOT_FOUND' });

    // TR-SS-07a: org session referencing another org's cycle
    cycleRepo.findById.mockResolvedValueOnce(
      aTrainingCycle({ organizationId: 'other-org' }),
    );
    await expect(
      service.createSession(coachActor, {
        organizationId: orgId,
        cycleId: 'other-org-cycle',
        title: 'Cross Org Cycle',
        sessionType: SessionType.TRACK,
        scheduledAt,
      }),
    ).rejects.toMatchObject({ code: 'CYCLE_SCOPE_MISMATCH' });

    // TR-SS-07b: autonomous session referencing an org cycle
    cycleRepo.findById.mockResolvedValueOnce(aTrainingCycle({ organizationId: orgId }));
    await expect(
      service.createSession(athleteActor, {
        cycleId: 'org-cycle',
        title: 'Auto With Org Cycle',
        sessionType: SessionType.SPRINTS,
        scheduledAt,
      }),
    ).rejects.toMatchObject({ code: 'CYCLE_SCOPE_MISMATCH' });

    // TR-SS-07c: autonomous session referencing another user's personal cycle
    cycleRepo.findById.mockResolvedValueOnce(
      aTrainingCycle({ organizationId: null, createdBy: 'other-user' }),
    );
    await expect(
      service.createSession(athleteActor, {
        cycleId: 'foreign-personal-cycle',
        title: 'Auto With Foreign Personal Cycle',
        sessionType: SessionType.SPRINTS,
        scheduledAt,
      }),
    ).rejects.toMatchObject({ code: 'CYCLE_SCOPE_MISMATCH' });
  });

  it('[TR-SS-09] [TR-SS-10] [TR-SS-11] should return all attendances with sRPE to staff, only own attendance to athlete, and 404 to unauthorized/missing', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade } = setup();
    const session = aTrainingSession({
      organizationId: orgId,
      durationMinutes: 60,
      visibility: Visibility.ORGANIZATION,
    });
    const att1 = aSessionAttendance({
      sessionId: session.id,
      athleteId: athleteActor.athleteProfileId,
      actualStatus: ActualAttendanceStatus.PRESENT,
      rpeFatigue: 7,
      confirmedBy: coachActor.userId,
    });
    const att2 = aSessionAttendance({
      id: '33000000-0000-4000-8000-000000000002',
      sessionId: session.id,
      athleteId: 'other-athlete-id',
      actualStatus: ActualAttendanceStatus.PRESENT,
      rpeFatigue: 8,
      confirmedBy: coachActor.userId,
    });

    // TR-SS-09: staff sees all attendances with derived sRPE (420 and 480)
    sessionRepo.findById.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    attendanceRepo.listBySession.mockResolvedValueOnce([att1, att2]);
    const staffDetail = await service.getSessionDetailById(coachActor, session.id);
    expect(staffDetail.attendances).toHaveLength(2);
    expect(staffDetail.attendances.map((a) => a.srpe)).toEqual([420, 480]);

    // TR-SS-10: athlete sees ONLY their own attendance
    sessionRepo.findById.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    attendanceRepo.listBySession.mockResolvedValueOnce([att1, att2]);
    const athleteDetail = await service.getSessionDetailById(athleteActor, session.id);
    expect(athleteDetail.attendances).toHaveLength(1);
    expect(athleteDetail.attendances[0]?.athleteId).toBe(athleteActor.athleteProfileId);
    expect(athleteDetail.attendances[0]?.srpe).toBe(420);

    // TR-SS-11: missing or non-member -> 404 TRAINING_SESSION_NOT_FOUND
    sessionRepo.findById.mockResolvedValueOnce(null);
    await expect(service.getSessionDetailById(athleteActor, 'missing')).rejects.toMatchObject({
      code: 'TRAINING_SESSION_NOT_FOUND',
    });

    sessionRepo.findById.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    attendanceRepo.listBySession.mockResolvedValueOnce([att1]);
    await expect(service.getSessionDetailById(athleteActor, session.id)).rejects.toMatchObject({
      code: 'TRAINING_SESSION_NOT_FOUND',
    });
  });

  it('[TR-SS-12] [TR-SS-15] should enforce manage permissions and status/field editability rules on update and changeStatus', async () => {
    const { service, sessionRepo, attendanceRepo, iamFacade } = setup();
    const orgSession = aTrainingSession({
      organizationId: orgId,
      status: SessionStatus.SCHEDULED,
    });

    // Active ATHLETE cannot update or changeStatus on org session -> 403 SESSION_MANAGEMENT_DENIED
    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    await expect(
      service.changeSessionStatus(athleteActor, orgSession.id, SessionStatus.IN_PROGRESS),
    ).rejects.toMatchObject({ code: 'SESSION_MANAGEMENT_DENIED' });

    // Non-member gets 404 anti-enumeration
    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    await expect(
      service.updateSession(athleteActor, orgSession.id, { title: 'Hack' }),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    // Foreign autonomous session gets 404 anti-enumeration
    sessionRepo.findById.mockResolvedValueOnce(
      anAutonomousSession({ createdBy: 'other-user' }),
    );
    await expect(
      service.updateSession(athleteActor, 'auto-other', { title: 'Hack' }),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    // Staff transitions SCHEDULED -> IN_PROGRESS and updates fields + transitions to COMPLETED via RESTful PATCH
    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    attendanceRepo.listBySession.mockResolvedValueOnce([]);
    const inProgress = await service.changeSessionStatus(
      coachActor,
      orgSession.id,
      SessionStatus.IN_PROGRESS,
    );
    expect(inProgress.status).toBe(SessionStatus.IN_PROGRESS);

    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    attendanceRepo.listBySession.mockResolvedValueOnce([]);
    const completed = await service.updateSession(coachActor, orgSession.id, {
      durationMinutes: 75,
      coachSummary: 'Sesión completada con éxito',
      status: SessionStatus.COMPLETED,
    });
    expect(completed.status).toBe(SessionStatus.COMPLETED);
    expect(completed.durationMinutes).toBe(75);

    // Editing title on COMPLETED session -> 409 SESSION_NOT_EDITABLE
    sessionRepo.findById.mockResolvedValueOnce(orgSession);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    await expect(
      service.updateSession(coachActor, orgSession.id, { title: 'Disallowed' }),
    ).rejects.toMatchObject({ code: 'SESSION_NOT_EDITABLE' });
  });

  it('[TR-SS-13] [TR-SS-14] should list paginated sessions (org vs personal) and reject from > to with INVALID_DATE_RANGE', async () => {
    const { service, sessionRepo, iamFacade } = setup();
    const sample = aTrainingSession({ organizationId: orgId });

    await expect(
      service.listSessions(athleteActor, {
        from: new Date('2026-03-20T00:00:00.000Z'),
        to: new Date('2026-03-10T00:00:00.000Z'),
        limit: 20,
        offset: 0,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });

    // Non-member listing org sessions -> 403 INSUFFICIENT_ORG_ROLE
    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    await expect(
      service.listSessions(athleteActor, { organizationId: orgId, limit: 20, offset: 0 }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_ORG_ROLE' });

    // Member listing org sessions
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    sessionRepo.listForOrganization.mockResolvedValueOnce({
      items: [sample],
      total: 1,
    });
    const orgPage = await service.listSessions(athleteActor, {
      organizationId: orgId,
      limit: 20,
      offset: 0,
    });
    expect(orgPage.total).toBe(1);
    expect(sessionRepo.listForOrganization).toHaveBeenCalledWith(
      orgId,
      {},
      { limit: 20, offset: 0 },
      { isStaff: false, athleteProfileId: athleteActor.athleteProfileId },
    );

    // Personal/user feed without organizationId
    sessionRepo.listForUser.mockResolvedValueOnce({
      items: [anAutonomousSession({ createdBy: athleteActor.userId })],
      total: 1,
    });
    const userPage = await service.listSessions(athleteActor, { limit: 10, offset: 5 });
    expect(userPage.limit).toBe(10);
    expect(userPage.offset).toBe(5);
    expect(userPage.items).toHaveLength(1);
  });
});
