import {
  aRecordedBikeSnapshot,
  aTimeTrialRound,
} from '../../../testing/timetrials.fixtures';
import { TimeTrialRoundMapper } from './time-trial-round.mapper';

describe('TimeTrialRoundMapper', () => {
  it('should round-trip TimeTrialRound preserving splits JSONB, bike_snapshot JSONB and invalidation fields bit-for-bit', () => {
    const snapshotWithFront = aRecordedBikeSnapshot({
      frontTire: {
        id: '10000000-0000-4000-8000-000000000007',
        brand: 'Maxxis',
        model: 'Torch',
        sizeLabel: '20 x 1.85',
        effectiveCircumferenceMm: 1570.73,
        effectiveDiameterIn: 19.68,
      },
    });

    const round = aTimeTrialRound({
      splits: [
        { label: 'Holeshot', timeMs: 3120 },
        { label: 'Meta', timeMs: 32450 },
      ],
      bikeSnapshot: snapshotWithFront,
    });
    const orm = TimeTrialRoundMapper.toOrm(round);
    expect(orm.bikeSnapshot.computedGearing).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });
    expect(TimeTrialRoundMapper.toDomain(orm).toSnapshot()).toEqual(round.toSnapshot());

    const invalidatedNoSplits = aTimeTrialRound({
      reactionTimeMs: null,
      restSeconds: null,
      splits: null,
      bikeSetupId: null,
      isValid: false,
      invalidationReason: 'Resbalón en partidor',
    });
    expect(
      TimeTrialRoundMapper.toDomain(
        TimeTrialRoundMapper.toOrm(invalidatedNoSplits),
      ).toSnapshot(),
    ).toEqual(invalidatedNoSplits.toSnapshot());
  });
});
