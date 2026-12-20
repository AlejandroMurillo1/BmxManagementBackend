import { Visibility } from '../../../../shared/domain/visibility.enum';
import type { AthleteAccessContextValue, AuthenticatedUser } from '../../../iam';
import type { TimeTrialQueryService } from '../../application/services/time-trial-query.service';
import type { TimeTrialRecordingService } from '../../application/services/time-trial-recording.service';
import type { TimeTrialBlockDetailView } from '../../application/views/time-trial-block.view';
import type { TimeTrialRoundView } from '../../application/views/time-trial-round.view';
import { TimingMethod } from '../../domain/enums/timing-method.enum';
import { TrackCondition } from '../../domain/enums/track-condition.enum';
import { aRecordedBikeSnapshot } from '../../testing/timetrials.fixtures';
import { TimeTrialController } from './time-trial.controller';

describe('TimeTrialController', () => {
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'coach@club.co',
    athleteProfileId: '550e8400-e29b-41d4-a716-446655440011',
  };

  const sampleRound: TimeTrialRoundView = {
    id: '42000000-0000-4000-8000-000000000001',
    blockId: '41000000-0000-4000-8000-000000000001',
    athleteId: '550e8400-e29b-41d4-a716-446655440011',
    roundNumber: 1,
    timeMs: 32450,
    reactionTimeMs: 142,
    restSeconds: 180,
    splits: [{ label: 'Holeshot', timeMs: 3120 }],
    bikeSetupId: '550e8400-e29b-41d4-a716-446655440099',
    bikeSnapshot: aRecordedBikeSnapshot(),
    isValid: true,
    invalidationReason: null,
    visibility: Visibility.ORGANIZATION,
    recordedAt: new Date('2026-04-02T15:00:00.000Z'),
    recordedBy: actor.userId,
  };

  const sampleBlock: TimeTrialBlockDetailView = {
    id: '41000000-0000-4000-8000-000000000001',
    sessionId: '550e8400-e29b-41d4-a716-446655440041',
    testTypeId: '30000000-0000-4000-8000-000000000002',
    trackCondition: TrackCondition.DRY,
    windCondition: null,
    timingMethod: TimingMethod.PHOTOCELL,
    hasRivals: false,
    notes: null,
    createdBy: actor.userId,
    createdAt: new Date('2026-04-02T14:30:00.000Z'),
    rounds: [sampleRound],
  };

  function setup() {
    const recordingService: jest.Mocked<
      Pick<TimeTrialRecordingService, 'createSessionBlock' | 'recordBlockRound'>
    > = {
      createSessionBlock: jest.fn(),
      recordBlockRound: jest.fn(),
    };

    const queryService: jest.Mocked<
      Pick<
        TimeTrialQueryService,
        | 'listSessionBlocksWithVisibleRounds'
        | 'listAthleteRoundsByScope'
        | 'invalidateRecordedRound'
      >
    > = {
      listSessionBlocksWithVisibleRounds: jest.fn(),
      listAthleteRoundsByScope: jest.fn(),
      invalidateRecordedRound: jest.fn(),
    };

    const controller = new TimeTrialController(
      recordingService as unknown as TimeTrialRecordingService,
      queryService as unknown as TimeTrialQueryService,
    );
    return { controller, recordingService, queryService };
  }

  it('should delegate createSessionTimeTrialBlock, listSessionTimeTrialBlocks, recordBlockTimeTrialRound, listAthleteTimeTrialRounds and invalidateTimeTrialRound', async () => {
    const { controller, recordingService, queryService } = setup();
    recordingService.createSessionBlock.mockResolvedValueOnce(sampleBlock);
    queryService.listSessionBlocksWithVisibleRounds.mockResolvedValueOnce([sampleBlock]);
    recordingService.recordBlockRound.mockResolvedValueOnce(sampleRound);
    queryService.listAthleteRoundsByScope.mockResolvedValueOnce({
      items: [{ ...sampleRound, splits: null }],
      total: 1,
      limit: 20,
      offset: 0,
    });
    queryService.invalidateRecordedRound.mockResolvedValueOnce({
      ...sampleRound,
      isValid: false,
      invalidationReason: 'Caída en peralte 2',
    });

    const createdBlock = await controller.createSessionTimeTrialBlock(
      actor,
      sampleBlock.sessionId,
      {
        testTypeId: sampleBlock.testTypeId,
        trackCondition: TrackCondition.DRY,
        timingMethod: TimingMethod.PHOTOCELL,
      },
    );
    expect(createdBlock.id).toBe(sampleBlock.id);

    const listedBlocks = await controller.listSessionTimeTrialBlocks(
      actor,
      sampleBlock.sessionId,
    );
    expect(listedBlocks).toHaveLength(1);
    expect(listedBlocks[0]?.rounds).toHaveLength(1);

    const recordedRound = await controller.recordBlockTimeTrialRound(
      actor,
      sampleBlock.id,
      {
        athleteId: sampleRound.athleteId,
        roundNumber: 1,
        timeMs: 32450,
        recordedAt: '2026-04-02T15:00:00.000Z',
      },
    );
    expect(recordingService.recordBlockRound).toHaveBeenCalledWith(
      { userId: actor.userId, athleteProfileId: actor.athleteProfileId },
      sampleBlock.id,
      expect.objectContaining({
        recordedAt: new Date('2026-04-02T15:00:00.000Z'),
      }),
    );
    expect(recordedRound.recordedAt).toBe('2026-04-02T15:00:00.000Z');

    // Also test recordBlockTimeTrialRound without optional recordedAt
    recordingService.recordBlockRound.mockResolvedValueOnce(sampleRound);
    await controller.recordBlockTimeTrialRound(actor, sampleBlock.id, {
      athleteId: sampleRound.athleteId,
      roundNumber: 2,
      timeMs: 32100,
    });

    const scopeCtx: AthleteAccessContextValue = {
      athleteProfileId: sampleRound.athleteId,
      scope: { kind: 'OWNER' },
    };
    const page = await controller.listAthleteTimeTrialRounds(
      sampleRound.athleteId,
      scopeCtx,
      {
        trackId: '20000000-0000-4000-8000-000000000001',
        testTypeId: sampleBlock.testTypeId,
        from: '2026-04-01T00:00:00.000Z',
        to: '2026-04-30T23:59:59.999Z',
        includeInvalid: true,
        limit: 20,
        offset: 0,
      },
    );
    expect(queryService.listAthleteRoundsByScope).toHaveBeenCalledWith(
      sampleRound.athleteId,
      { kind: 'OWNER' },
      {
        trackId: '20000000-0000-4000-8000-000000000001',
        testTypeId: sampleBlock.testTypeId,
        from: new Date('2026-04-01T00:00:00.000Z'),
        to: new Date('2026-04-30T23:59:59.999Z'),
        includeInvalid: true,
        limit: 20,
        offset: 0,
      },
    );
    expect(page.total).toBe(1);

    // Also test listAthleteTimeTrialRounds without optional dates
    queryService.listAthleteRoundsByScope.mockResolvedValueOnce({
      items: [],
      total: 0,
      limit: 10,
      offset: 0,
    });
    await controller.listAthleteTimeTrialRounds(sampleRound.athleteId, scopeCtx, {
      limit: 10,
      offset: 0,
    });

    const invalidated = await controller.invalidateTimeTrialRound(
      actor,
      sampleRound.id,
      {
        isValid: false,
        invalidationReason: 'Caída en peralte 2',
      },
    );
    expect(invalidated.isValid).toBe(false);
    expect(invalidated.invalidationReason).toBe('Caída en peralte 2');
  });
});
