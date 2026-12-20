import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { type BikeSnapshotV1, type EquipmentFacade, WheelClass } from '../../../equipment';
import type { IamFacade } from '../../../iam';
import {
  type SessionContext,
  SessionStatus,
  SessionType,
  type TrainingFacade,
} from '../../../training';
import { TestTypeCategory } from '../../domain/enums/test-type-category.enum';
import { TimingMethod } from '../../domain/enums/timing-method.enum';
import { TrackCondition } from '../../domain/enums/track-condition.enum';
import { WindCondition } from '../../domain/enums/wind-condition.enum';
import { TIMETRIALS_EVENTS } from '../../domain/events/round-recorded.event';
import type { TestTypeRepository } from '../../domain/repositories/test-type.repository.interface';
import type { TimeTrialBlockRepository } from '../../domain/repositories/time-trial-block.repository.interface';
import type { TimeTrialRoundRepository } from '../../domain/repositories/time-trial-round.repository.interface';
import {
  aTestType,
  aTimeTrialBlock,
  SEEDED_TEST_TYPE_HOLESHOT_ID,
  SEEDED_TRACK_CALI_ID,
} from '../../testing/timetrials.fixtures';
import { TimeTrialRecordingService } from './time-trial-recording.service';

const FROZEN_SNAPSHOT: BikeSnapshotV1 = Object.freeze({
  schemaVersion: 1,
  bikeSetupId: '550e8400-e29b-41d4-a716-446655440099',
  name: 'Meybo Holeshot Carbon',
  wheelClass: WheelClass.CLASS_20,
  frame: 'Meybo HSX',
  frameSize: 'Pro XXL',
  handlebar: 'Box One',
  handlebarRiseIn: 8.25,
  crankLengthMm: 175,
  chainringTeeth: 44,
  rearCogTeeth: 16,
  rearTire: Object.freeze({
    id: '10000000-0000-4000-8000-000000000006',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
  }),
  frontTire: null,
  psiFront: 85,
  psiRear: 90,
  computedGearing: Object.freeze({
    rolloutM: 4.28,
    gearInches: 53.57,
    gainRatio: 3.89,
  }),
  capturedAt: '2026-04-02T15:00:00.000Z',
});

function makeOrgSession(overrides: Partial<SessionContext> = {}): SessionContext {
  return {
    id: '550e8400-e29b-41d4-a716-446655440041',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    cycleId: null,
    trackId: SEEDED_TRACK_CALI_ID,
    visibility: Visibility.ORGANIZATION,
    status: SessionStatus.IN_PROGRESS,
    sessionType: SessionType.TIME_TRIAL,
    scheduledAt: new Date('2026-04-02T14:00:00.000Z'),
    durationMinutes: 90,
    createdBy: '550e8400-e29b-41d4-a716-446655440001',
    ...overrides,
  };
}

function setup() {
  const clock = new FixedClock('2026-04-02T15:00:00.000Z');
  const callOrder: string[] = [];

  const uow: UnitOfWork = {
    async run<T>(work: () => Promise<T>): Promise<T> {
      callOrder.push('uow:start');
      const result = await work();
      callOrder.push('uow:commit');
      return result;
    },
  };

  const blockRepo: jest.Mocked<TimeTrialBlockRepository> = {
    findById: jest.fn(),
    findByIds: jest.fn(),
    listBySession: jest.fn(),
    save: jest.fn(),
  };

  const roundRepo: jest.Mocked<TimeTrialRoundRepository> = {
    findById: jest.fn(),
    findByIds: jest.fn(),
    existsByBlockAthleteAndRoundNumber: jest.fn(),
    listByBlock: jest.fn(),
    listByBlocks: jest.fn(),
    listByAthlete: jest.fn(),
    save: jest.fn().mockImplementation(async () => {
      callOrder.push('roundRepo:save');
    }),
    updateValidationState: jest.fn(),
  };

  const testTypeRepo: jest.Mocked<TestTypeRepository> = {
    findById: jest.fn(),
    existsByNameInScope: jest.fn(),
    listAvailableForOrganization: jest.fn(),
    save: jest.fn(),
  };

  const iamFacade: jest.Mocked<Pick<IamFacade, 'isStaffOf' | 'isActiveAthleteOf'>> = {
    isStaffOf: jest.fn(),
    isActiveAthleteOf: jest.fn(),
  };

  const equipmentFacade: jest.Mocked<Pick<EquipmentFacade, 'buildBikeSnapshot'>> = {
    buildBikeSnapshot: jest.fn(),
  };

  const trainingFacade: jest.Mocked<Pick<TrainingFacade, 'getSessionContext'>> = {
    getSessionContext: jest.fn(),
  };

  const eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>> = {
    emitAsync: jest.fn().mockImplementation(async () => {
      callOrder.push('event:emitAsync');
      return [];
    }),
  };

  const service = new TimeTrialRecordingService(
    blockRepo,
    roundRepo,
    testTypeRepo,
    iamFacade as unknown as IamFacade,
    equipmentFacade as unknown as EquipmentFacade,
    trainingFacade as unknown as TrainingFacade,
    eventEmitter as unknown as EventEmitter2,
    uow,
    clock,
  );

  return {
    service,
    blockRepo,
    roundRepo,
    testTypeRepo,
    iamFacade,
    equipmentFacade,
    trainingFacade,
    eventEmitter,
    callOrder,
  };
}

describe('TimeTrialRecordingService', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';
  const coachActor = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    athleteProfileId: null,
  };
  const athleteActor = {
    userId: '550e8400-e29b-41d4-a716-446655440002',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };

  it('should create a time trial block for authorized staff or active athlete and reject missing/cancelled session, unauthorized actor or out-of-scope testType', async () => {
    const { service, blockRepo, testTypeRepo, iamFacade, trainingFacade } = setup();
    const orgSession = makeOrgSession();

    // Missing session -> 404 TRAINING_SESSION_NOT_FOUND
    trainingFacade.getSessionContext.mockResolvedValueOnce(null);
    await expect(
      service.createSessionBlock(coachActor, 'missing', {
        testTypeId: SEEDED_TEST_TYPE_HOLESHOT_ID,
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.PHOTOCELL,
      }),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    // Unauthorized coach from another club -> 403 SESSION_WRITE_DENIED
    trainingFacade.getSessionContext.mockResolvedValueOnce(orgSession);
    iamFacade.isStaffOf.mockResolvedValueOnce(false);
    await expect(
      service.createSessionBlock(coachActor, orgSession.id, {
        testTypeId: SEEDED_TEST_TYPE_HOLESHOT_ID,
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.PHOTOCELL,
      }),
    ).rejects.toMatchObject({ code: 'SESSION_WRITE_DENIED' });

    // CANCELLED session -> 409 SESSION_CANCELLED
    trainingFacade.getSessionContext.mockResolvedValueOnce(
      makeOrgSession({ status: SessionStatus.CANCELLED }),
    );
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    await expect(
      service.createSessionBlock(coachActor, orgSession.id, {
        testTypeId: SEEDED_TEST_TYPE_HOLESHOT_ID,
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.PHOTOCELL,
      }),
    ).rejects.toMatchObject({ code: 'SESSION_CANCELLED' });

    // Out-of-scope testType belonging to another organization -> 422 TEST_TYPE_NOT_FOUND
    trainingFacade.getSessionContext.mockResolvedValueOnce(orgSession);
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    testTypeRepo.findById.mockResolvedValueOnce(
      aTestType({
        organizationId: 'other-org',
        category: TestTypeCategory.SPRINT,
        isSystemDefault: false,
      }),
    );
    await expect(
      service.createSessionBlock(coachActor, orgSession.id, {
        testTypeId: 'foreign-tt',
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.PHOTOCELL,
      }),
    ).rejects.toMatchObject({ code: 'TEST_TYPE_NOT_FOUND' });

    // Valid block creation by staff
    trainingFacade.getSessionContext.mockResolvedValueOnce(orgSession);
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    testTypeRepo.findById.mockResolvedValueOnce(
      aTestType({ id: SEEDED_TEST_TYPE_HOLESHOT_ID }),
    );

    const createdBlock = await service.createSessionBlock(coachActor, orgSession.id, {
      testTypeId: SEEDED_TEST_TYPE_HOLESHOT_ID,
      trackCondition: TrackCondition.DRY,
      windCondition: WindCondition.TAILWIND,
      timingMethod: TimingMethod.PHOTOCELL,
      hasRivals: true,
      notes: 'Bloque principal',
    });

    expect(blockRepo.save).toHaveBeenCalledTimes(1);
    expect(createdBlock.sessionId).toBe(orgSession.id);
    expect(createdBlock.hasRivals).toBe(true);
  });

  it('should record an online round freezing bike_snapshot via EquipmentFacade (including primary fallback) and emit timetrials.round.recorded AFTER commit', async () => {
    const {
      service,
      blockRepo,
      roundRepo,
      iamFacade,
      equipmentFacade,
      trainingFacade,
      eventEmitter,
      callOrder,
    } = setup();
    const orgSession = makeOrgSession();
    const block = aTimeTrialBlock({ sessionId: orgSession.id });

    blockRepo.findById.mockResolvedValueOnce(block);
    trainingFacade.getSessionContext.mockResolvedValueOnce(orgSession);
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    iamFacade.isActiveAthleteOf.mockResolvedValueOnce(true);
    roundRepo.existsByBlockAthleteAndRoundNumber.mockResolvedValueOnce(false);
    equipmentFacade.buildBikeSnapshot.mockResolvedValueOnce(FROZEN_SNAPSHOT);

    const recorded = await service.recordBlockRound(coachActor, block.id, {
      athleteId: athleteActor.athleteProfileId,
      roundNumber: 1,
      timeMs: 3180,
      reactionTimeMs: 138,
      restSeconds: 180,
      psiFront: 85,
      psiRear: 90,
    });

    expect(equipmentFacade.buildBikeSnapshot).toHaveBeenCalledWith({
      athleteId: athleteActor.athleteProfileId,
      bikeSetupId: null,
      psiFront: 85,
      psiRear: 90,
    });
    expect(recorded.bikeSetupId).toBe(FROZEN_SNAPSHOT.bikeSetupId);
    expect(recorded.bikeSnapshot.computedGearing.rolloutM).toBe(4.28);
    expect(recorded.visibility).toBe(Visibility.ORGANIZATION);

    // Strictly AFTER transaction commit
    expect(callOrder).toEqual([
      'uow:start',
      'roundRepo:save',
      'uow:commit',
      'event:emitAsync',
    ]);
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
      TIMETRIALS_EVENTS.ROUND_RECORDED,
      expect.objectContaining({
        roundId: recorded.id,
        blockId: block.id,
        sessionId: orgSession.id,
        organizationId: orgId,
        trackId: SEEDED_TRACK_CALI_ID,
        testTypeId: block.testTypeId,
        athleteId: athleteActor.athleteProfileId,
        timeMs: 3180,
        visibility: Visibility.ORGANIZATION,
      }),
    );
  });

  it('should support autonomous athlete recording PRIVATE rounds and reject ORGANIZATION visibility, foreign actors, non-member athletes or duplicate roundNumber', async () => {
    const {
      service,
      blockRepo,
      roundRepo,
      testTypeRepo,
      iamFacade,
      equipmentFacade,
      trainingFacade,
    } = setup();

    const autonomousSession = makeOrgSession({
      id: 'auto-session-1',
      organizationId: null,
      visibility: Visibility.PRIVATE,
      createdBy: athleteActor.userId,
    });

    // Foreign user cannot create block in autonomous session -> 403 SESSION_WRITE_DENIED
    trainingFacade.getSessionContext.mockResolvedValueOnce(autonomousSession);
    await expect(
      service.createSessionBlock(coachActor, autonomousSession.id, {
        testTypeId: SEEDED_TEST_TYPE_HOLESHOT_ID,
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.MANUAL_STOPWATCH,
      }),
    ).rejects.toMatchObject({ code: 'SESSION_WRITE_DENIED' });

    // Owner creates block in autonomous session
    trainingFacade.getSessionContext.mockResolvedValueOnce(autonomousSession);
    testTypeRepo.findById.mockResolvedValueOnce(aTestType());
    const autoBlock = await service.createSessionBlock(
      athleteActor,
      autonomousSession.id,
      {
        testTypeId: SEEDED_TEST_TYPE_HOLESHOT_ID,
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.MANUAL_STOPWATCH,
      },
    );

    const savedAutoBlock = aTimeTrialBlock({
      id: autoBlock.id,
      sessionId: autonomousSession.id,
      createdBy: athleteActor.userId,
    });

    // Autonomous round with visibility ORGANIZATION -> 422 AUTONOMOUS_ROUND_MUST_BE_PRIVATE
    blockRepo.findById.mockResolvedValueOnce(savedAutoBlock);
    trainingFacade.getSessionContext.mockResolvedValueOnce(autonomousSession);
    await expect(
      service.recordBlockRound(athleteActor, savedAutoBlock.id, {
        athleteId: athleteActor.athleteProfileId,
        roundNumber: 1,
        timeMs: 3200,
        visibility: Visibility.ORGANIZATION,
      }),
    ).rejects.toMatchObject({ code: 'AUTONOMOUS_ROUND_MUST_BE_PRIVATE' });

    // Autonomous round defaults to PRIVATE
    blockRepo.findById.mockResolvedValueOnce(savedAutoBlock);
    trainingFacade.getSessionContext.mockResolvedValueOnce(autonomousSession);
    roundRepo.existsByBlockAthleteAndRoundNumber.mockResolvedValueOnce(false);
    equipmentFacade.buildBikeSnapshot.mockResolvedValueOnce(FROZEN_SNAPSHOT);

    const privateRound = await service.recordBlockRound(
      athleteActor,
      savedAutoBlock.id,
      {
        athleteId: athleteActor.athleteProfileId,
        roundNumber: 1,
        timeMs: 3200,
      },
    );
    expect(privateRound.visibility).toBe(Visibility.PRIVATE);

    // Duplicate roundNumber -> 409 DUPLICATE_ROUND_NUMBER
    blockRepo.findById.mockResolvedValueOnce(savedAutoBlock);
    trainingFacade.getSessionContext.mockResolvedValueOnce(autonomousSession);
    roundRepo.existsByBlockAthleteAndRoundNumber.mockResolvedValueOnce(true);
    await expect(
      service.recordBlockRound(athleteActor, savedAutoBlock.id, {
        athleteId: athleteActor.athleteProfileId,
        roundNumber: 1,
        timeMs: 3190,
      }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_ROUND_NUMBER' });

    // Coach of Club A tries recording round for an athlete NOT in Club A -> 403 ATHLETE_RECORD_DENIED
    const orgSession = makeOrgSession();
    const orgBlock = aTimeTrialBlock({ sessionId: orgSession.id });
    blockRepo.findById.mockResolvedValueOnce(orgBlock);
    trainingFacade.getSessionContext.mockResolvedValueOnce(orgSession);
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    iamFacade.isActiveAthleteOf.mockResolvedValueOnce(false);
    await expect(
      service.recordBlockRound(coachActor, orgBlock.id, {
        athleteId: 'outsider-athlete',
        roundNumber: 1,
        timeMs: 3200,
      }),
    ).rejects.toMatchObject({ code: 'ATHLETE_RECORD_DENIED' });

    // Missing block -> 404 TIME_TRIAL_BLOCK_NOT_FOUND
    blockRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.recordBlockRound(coachActor, 'missing-block', {
        athleteId: athleteActor.athleteProfileId,
        roundNumber: 1,
        timeMs: 3200,
      }),
    ).rejects.toMatchObject({ code: 'TIME_TRIAL_BLOCK_NOT_FOUND' });
  });
});
