import { Visibility } from '../../../../shared/domain/visibility.enum';
import { type IamFacade, MembershipRole } from '../../../iam';
import {
  type SessionContext,
  SessionStatus,
  SessionType,
  type TrainingFacade,
} from '../../../training';
import type { TimeTrialBlockRepository } from '../../domain/repositories/time-trial-block.repository.interface';
import type { TimeTrialRoundRepository } from '../../domain/repositories/time-trial-round.repository.interface';
import {
  aTimeTrialBlock,
  aTimeTrialRound,
  SEEDED_TRACK_CALI_ID,
} from '../../testing/timetrials.fixtures';
import { TimeTrialQueryService } from './time-trial-query.service';

function makeSession(overrides: Partial<SessionContext> = {}): SessionContext {
  return {
    id: '550e8400-e29b-41d4-a716-446655440041',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    cycleId: null,
    trackId: SEEDED_TRACK_CALI_ID,
    visibility: Visibility.ORGANIZATION,
    status: SessionStatus.COMPLETED,
    sessionType: SessionType.TIME_TRIAL,
    scheduledAt: new Date('2026-04-02T14:00:00.000Z'),
    durationMinutes: 90,
    createdBy: '550e8400-e29b-41d4-a716-446655440001',
    ...overrides,
  };
}

function setup() {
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
    save: jest.fn(),
    updateValidationState: jest.fn(),
  };

  const iamFacade: jest.Mocked<
    Pick<IamFacade, 'getActiveRoles' | 'canReadAthleteRecord' | 'isStaffOf'>
  > = {
    getActiveRoles: jest.fn(),
    canReadAthleteRecord: jest.fn(),
    isStaffOf: jest.fn(),
  };

  const trainingFacade: jest.Mocked<Pick<TrainingFacade, 'getSessionContext'>> = {
    getSessionContext: jest.fn(),
  };

  const service = new TimeTrialQueryService(
    blockRepo,
    roundRepo,
    iamFacade as unknown as IamFacade,
    trainingFacade as unknown as TrainingFacade,
  );

  return { service, blockRepo, roundRepo, iamFacade, trainingFacade };
}

describe('TimeTrialQueryService', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';
  const coachActor = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440010',
  };
  const athleteActor = {
    userId: '550e8400-e29b-41d4-a716-446655440002',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };

  it('[TT-QRY-01] should list session blocks filtering rounds via IamFacade.canReadAthleteRecord (including own PRIVATE, excluding others PRIVATE) and enforce 404 anti-enumeration', async () => {
    const { service, blockRepo, roundRepo, iamFacade, trainingFacade } = setup();
    const session = makeSession();
    const block = aTimeTrialBlock({ sessionId: session.id });

    const rAthleteOrg = aTimeTrialRound({
      id: '42000000-0000-4000-8000-000000000001',
      blockId: block.id,
      athleteId: athleteActor.athleteProfileId,
      visibility: Visibility.ORGANIZATION,
    });
    const rAthletePrivate = aTimeTrialRound({
      id: '42000000-0000-4000-8000-000000000002',
      blockId: block.id,
      athleteId: athleteActor.athleteProfileId,
      roundNumber: 2,
      visibility: Visibility.PRIVATE,
    });
    const rCoachOwnPrivate = aTimeTrialRound({
      id: '42000000-0000-4000-8000-000000000003',
      blockId: block.id,
      athleteId: coachActor.athleteProfileId,
      roundNumber: 1,
      visibility: Visibility.PRIVATE,
    });

    trainingFacade.getSessionContext.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.COACH]);
    blockRepo.listBySession.mockResolvedValueOnce([block]);
    roundRepo.listByBlocks.mockResolvedValueOnce([
      rAthleteOrg,
      rAthletePrivate,
      rCoachOwnPrivate,
    ]);
    iamFacade.canReadAthleteRecord.mockImplementation(
      async (_viewerId, _athleteId, target) =>
        target.visibility === Visibility.ORGANIZATION,
    );

    const blocks = await service.listSessionBlocksWithVisibleRounds(
      coachActor,
      session.id,
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.rounds.map((r) => r.id)).toEqual([
      rAthleteOrg.id,
      rCoachOwnPrivate.id,
    ]);

    // Empty blocks session -> [] without querying rounds
    trainingFacade.getSessionContext.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([MembershipRole.ATHLETE]);
    blockRepo.listBySession.mockResolvedValueOnce([]);
    expect(
      await service.listSessionBlocksWithVisibleRounds(athleteActor, session.id),
    ).toEqual([]);

    // Autonomous session owned by athlete vs foreign user (404 anti-enumeration)
    const autoSession = makeSession({
      organizationId: null,
      visibility: Visibility.PRIVATE,
      createdBy: athleteActor.userId,
    });
    trainingFacade.getSessionContext.mockResolvedValueOnce(autoSession);
    await expect(
      service.listSessionBlocksWithVisibleRounds(coachActor, autoSession.id),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    // Missing session or non-member on org session -> 404
    trainingFacade.getSessionContext.mockResolvedValueOnce(null);
    await expect(
      service.listSessionBlocksWithVisibleRounds(coachActor, 'missing'),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });

    trainingFacade.getSessionContext.mockResolvedValueOnce(session);
    iamFacade.getActiveRoles.mockResolvedValueOnce([]);
    await expect(
      service.listSessionBlocksWithVisibleRounds(coachActor, session.id),
    ).rejects.toMatchObject({ code: 'TRAINING_SESSION_NOT_FOUND' });
  });

  it('[TT-QRY-02] [TT-QRY-03] [TT-QRY-04] should map OWNER, CLUB STAFF and SELECTION STAFF scopes accurately to repository filters and reject NONE scope or from > to', async () => {
    const { service, roundRepo } = setup();
    const round = aTimeTrialRound();

    // TT-QRY-02: OWNER scope -> includePrivate: true, allOrigins: true
    roundRepo.listByAthlete.mockResolvedValueOnce({ items: [round], total: 1 });
    const ownerPage = await service.listAthleteRoundsByScope(
      athleteActor.athleteProfileId,
      { kind: 'OWNER' },
      { limit: 20, offset: 0 },
    );
    expect(ownerPage.total).toBe(1);
    expect(roundRepo.listByAthlete).toHaveBeenLastCalledWith(
      athleteActor.athleteProfileId,
      expect.objectContaining({
        visibilityScope: {
          includePrivate: true,
          allOrigins: true,
          originOrganizationIds: [],
        },
      }),
      { limit: 20, offset: 0 },
    );

    // TT-QRY-03: CLUB STAFF scope -> includePrivate: false, allOrigins: false, originOrganizationIds: [orgId]
    roundRepo.listByAthlete.mockResolvedValueOnce({ items: [round], total: 1 });
    await service.listAthleteRoundsByScope(
      athleteActor.athleteProfileId,
      { kind: 'STAFF', allOrigins: false, originOrganizationIds: [orgId] },
      {
        trackId: SEEDED_TRACK_CALI_ID,
        includeInvalid: true,
        limit: 10,
        offset: 5,
      },
    );
    expect(roundRepo.listByAthlete).toHaveBeenLastCalledWith(
      athleteActor.athleteProfileId,
      {
        trackId: SEEDED_TRACK_CALI_ID,
        includeInvalid: true,
        visibilityScope: {
          includePrivate: false,
          allOrigins: false,
          originOrganizationIds: [orgId],
        },
      },
      { limit: 10, offset: 5 },
    );

    // TT-QRY-04: SELECTION STAFF scope -> includePrivate: false, allOrigins: true
    roundRepo.listByAthlete.mockResolvedValueOnce({ items: [round], total: 1 });
    await service.listAthleteRoundsByScope(
      athleteActor.athleteProfileId,
      { kind: 'STAFF', allOrigins: true, originOrganizationIds: [] },
      { limit: 20, offset: 0 },
    );
    expect(roundRepo.listByAthlete).toHaveBeenLastCalledWith(
      athleteActor.athleteProfileId,
      expect.objectContaining({
        visibilityScope: {
          includePrivate: false,
          allOrigins: true,
          originOrganizationIds: [],
        },
      }),
      { limit: 20, offset: 0 },
    );

    // NONE scope -> 403 ATHLETE_ACCESS_DENIED
    await expect(
      service.listAthleteRoundsByScope(
        athleteActor.athleteProfileId,
        { kind: 'NONE' },
        { limit: 20, offset: 0 },
      ),
    ).rejects.toMatchObject({ code: 'ATHLETE_ACCESS_DENIED' });

    // from > to -> 422 INVALID_DATE_RANGE
    await expect(
      service.listAthleteRoundsByScope(
        athleteActor.athleteProfileId,
        { kind: 'OWNER' },
        {
          from: new Date('2026-04-10T00:00:00.000Z'),
          to: new Date('2026-04-01T00:00:00.000Z'),
          limit: 20,
          offset: 0,
        },
      ),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });
  });

  it('[TT-QRY-05] [TT-QRY-06] should allow round owner or session org staff to invalidate a round via updateValidationState, and reject missing (404) or unauthorized (403)', async () => {
    const { service, blockRepo, roundRepo, iamFacade, trainingFacade } = setup();
    const session = makeSession();
    const block = aTimeTrialBlock({ sessionId: session.id });

    // TT-QRY-06: missing round -> 404 TIME_TRIAL_ROUND_NOT_FOUND
    roundRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.invalidateRecordedRound(coachActor, 'missing', 'Caída'),
    ).rejects.toMatchObject({ code: 'TIME_TRIAL_ROUND_NOT_FOUND' });

    // Unauthorized foreign athlete/coach -> 403 ROUND_INVALIDATION_DENIED
    const validRound1 = aTimeTrialRound({
      blockId: block.id,
      athleteId: athleteActor.athleteProfileId,
    });
    roundRepo.findById.mockResolvedValueOnce(validRound1);
    blockRepo.findById.mockResolvedValueOnce(block);
    trainingFacade.getSessionContext.mockResolvedValueOnce(session);
    iamFacade.isStaffOf.mockResolvedValueOnce(false);
    await expect(
      service.invalidateRecordedRound(
        { userId: 'outsider', athleteProfileId: 'other-ath' },
        validRound1.id,
        'Intento ajeno',
      ),
    ).rejects.toMatchObject({ code: 'ROUND_INVALIDATION_DENIED' });
    expect(roundRepo.updateValidationState).not.toHaveBeenCalled();

    // TT-QRY-05a: Owner athlete invalidates own round
    const validRound2 = aTimeTrialRound({
      blockId: block.id,
      athleteId: athleteActor.athleteProfileId,
    });
    roundRepo.findById.mockResolvedValueOnce(validRound2);
    blockRepo.findById.mockResolvedValueOnce(block);
    trainingFacade.getSessionContext.mockResolvedValueOnce(session);
    const ownerInvalidated = await service.invalidateRecordedRound(
      athleteActor,
      validRound2.id,
      '  Resbalón en partidor  ',
    );
    expect(ownerInvalidated.isValid).toBe(false);
    expect(ownerInvalidated.invalidationReason).toBe('Resbalón en partidor');
    expect(roundRepo.updateValidationState).toHaveBeenCalledTimes(1);

    // TT-QRY-05b: Session org staff invalidates athlete round
    const validRound3 = aTimeTrialRound({
      blockId: block.id,
      athleteId: athleteActor.athleteProfileId,
    });
    roundRepo.findById.mockResolvedValueOnce(validRound3);
    blockRepo.findById.mockResolvedValueOnce(block);
    trainingFacade.getSessionContext.mockResolvedValueOnce(session);
    iamFacade.isStaffOf.mockResolvedValueOnce(true);
    const coachInvalidated = await service.invalidateRecordedRound(
      { userId: coachActor.userId, athleteProfileId: null },
      validRound3.id,
      'Sensor fotocelda obstruido',
    );
    expect(coachInvalidated.isValid).toBe(false);
    expect(roundRepo.updateValidationState).toHaveBeenCalledTimes(2);
  });
});
