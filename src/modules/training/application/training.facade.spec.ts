import type { UnitOfWork } from '../../../shared/application/unit-of-work.port';
import { Visibility } from '../../../shared/domain/visibility.enum';
import { FixedClock } from '../../../shared/testing/fixed-clock';
import type { IamFacade } from '../../iam';
import { SessionStatus } from '../domain/enums/session-status.enum';
import { SessionType } from '../domain/enums/session-type.enum';
import type { SessionAttendanceRepository } from '../domain/repositories/session-attendance.repository.interface';
import type { TrainingCycleRepository } from '../domain/repositories/training-cycle.repository.interface';
import type { TrainingSessionRepository } from '../domain/repositories/training-session.repository.interface';
import { SessionAccessPolicyService } from '../domain/services/session-access-policy.service';
import { TrainingLoadCalculatorService } from '../domain/services/training-load-calculator.service';
import { aTrainingSession } from '../testing/training.fixtures';
import { TrainingSessionService } from './services/training-session.service';
import { TrainingFacade } from './training.facade';

function setup() {
  const clock = new FixedClock('2026-03-10T10:00:00.000Z');
  const uow: UnitOfWork = {
    async run<T>(work: () => Promise<T>): Promise<T> {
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

  const iamFacade = {} as unknown as IamFacade;

  const sessionService = new TrainingSessionService(
    sessionRepo,
    cycleRepo,
    attendanceRepo,
    iamFacade,
    new SessionAccessPolicyService(),
    new TrainingLoadCalculatorService(),
    uow,
    clock,
  );

  const facade = new TrainingFacade(sessionService);
  return { facade, sessionRepo };
}

describe('TrainingFacade', () => {
  it('[TR-FAC-01] should return full SessionContext for an existing session', async () => {
    const { facade, sessionRepo } = setup();
    const session = aTrainingSession({
      trackId: '550e8400-e29b-41d4-a716-446655440077',
      durationMinutes: 90,
      visibility: Visibility.ORGANIZATION,
      status: SessionStatus.IN_PROGRESS,
      sessionType: SessionType.TIME_TRIAL,
    });
    sessionRepo.findById.mockResolvedValueOnce(session);

    const ctx = await facade.getSessionContext(session.id);
    expect(ctx).toEqual({
      id: session.id,
      organizationId: session.organizationId,
      cycleId: session.cycleId,
      trackId: '550e8400-e29b-41d4-a716-446655440077',
      visibility: Visibility.ORGANIZATION,
      status: SessionStatus.IN_PROGRESS,
      sessionType: SessionType.TIME_TRIAL,
      scheduledAt: session.scheduledAt,
      durationMinutes: 90,
      createdBy: session.createdBy,
    });
  });

  it('[TR-FAC-02] should return null when session does not exist', async () => {
    const { facade, sessionRepo } = setup();
    sessionRepo.findById.mockResolvedValueOnce(null);

    expect(await facade.getSessionContext('missing')).toBeNull();
  });

  it('[TR-FAC-03] should return [] without querying DB when getSessionContexts([]) is empty, and batch-fetch non-empty IDs', async () => {
    const { facade, sessionRepo } = setup();

    expect(await facade.getSessionContexts([])).toEqual([]);
    expect(sessionRepo.findByIds).not.toHaveBeenCalled();

    const s1 = aTrainingSession();
    sessionRepo.findByIds.mockResolvedValueOnce([s1]);
    const list = await facade.getSessionContexts([s1.id]);
    expect(sessionRepo.findByIds).toHaveBeenCalledWith([s1.id]);
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe(s1.id);
  });

  it('[TR-FAC-04] should compute sRPE via TrainingSessionService -> TrainingLoadCalculatorService', () => {
    const { facade } = setup();

    expect(facade.computeSrpe(8, 60)).toBe(480);
    expect(facade.computeSrpe(null, 60)).toBeNull();
  });
});
