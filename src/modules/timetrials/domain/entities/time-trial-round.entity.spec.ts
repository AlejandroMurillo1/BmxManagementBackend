import { Visibility } from '../../../../shared/domain/visibility.enum';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import type { RecordedBikeSnapshot } from '../value-objects/recorded-bike-snapshot';
import { TimeTrialRound } from './time-trial-round.entity';

const SAMPLE_BIKE_SNAPSHOT: RecordedBikeSnapshot = Object.freeze({
  schemaVersion: 1,
  bikeSetupId: '550e8400-e29b-41d4-a716-446655440099',
  name: 'Meybo Holeshot Carbon',
  wheelClass: 'CLASS_20',
  frame: 'Meybo HSX',
  frameSize: 'Pro XXL',
  handlebar: 'Box One',
  handlebarRiseIn: 8.25,
  crankLengthMm: 175,
  chainringTeeth: 44,
  rearCogTeeth: 16,
  rearTire: {
    id: '10000000-0000-4000-8000-000000000006',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
  },
  frontTire: null,
  psiFront: 85,
  psiRear: 90,
  computedGearing: {
    rolloutM: 4.28,
    gearInches: 53.57,
    gainRatio: 3.89,
  },
  capturedAt: '2026-04-02T14:30:00.000Z',
});

describe('TimeTrialRound entity', () => {
  const clock = new FixedClock('2026-04-02T14:35:00.000Z');
  const blockId = '550e8400-e29b-41d4-a716-446655440061';
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const recordedBy = '550e8400-e29b-41d4-a716-446655440001';

  it('[TT-RND-01] should record a valid online round with strictly increasing splits, frozen bikeSnapshot and integer milliseconds', () => {
    const customRecordedAt = new Date('2026-04-02T14:32:00.000Z');
    const round = TimeTrialRound.recordOnlineRound(
      {
        blockId,
        athleteId,
        roundNumber: 1,
        timeMs: 32450,
        reactionTimeMs: 142,
        restSeconds: 0,
        splits: [
          { label: '  Holeshot  ', timeMs: 3120 },
          { label: 'Primera Recta', timeMs: 8950 },
          { label: 'Meta', timeMs: 32450 },
        ],
        bikeSetupId: SAMPLE_BIKE_SNAPSHOT.bikeSetupId,
        bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
        visibility: Visibility.ORGANIZATION,
        recordedAt: customRecordedAt,
        recordedBy,
      },
      clock,
    );

    expect(round.id).toBeDefined();
    expect(round.blockId).toBe(blockId);
    expect(round.athleteId).toBe(athleteId);
    expect(round.roundNumber).toBe(1);
    expect(round.timeMs).toBe(32450);
    expect(round.reactionTimeMs).toBe(142);
    expect(round.restSeconds).toBe(0);
    expect(round.splits).toEqual([
      { label: 'Holeshot', timeMs: 3120 },
      { label: 'Primera Recta', timeMs: 8950 },
      { label: 'Meta', timeMs: 32450 },
    ]);
    expect(round.bikeSetupId).toBe(SAMPLE_BIKE_SNAPSHOT.bikeSetupId);
    expect(round.bikeSnapshot.computedGearing.rolloutM).toBe(4.28);
    expect(Object.isFrozen(round.bikeSnapshot)).toBe(true);
    expect(round.isValid).toBe(true);
    expect(round.invalidationReason).toBeNull();
    expect(round.visibility).toBe(Visibility.ORGANIZATION);
    expect(round.recordedAt.toISOString()).toBe('2026-04-02T14:32:00.000Z');
    expect(round.recordedBy).toBe(recordedBy);
    expect(TimeTrialRound.restore(round.toSnapshot()).toSnapshot()).toEqual(
      round.toSnapshot(),
    );

    // Default recordedAt to clock.now() when omitted, non-null frontTire and null optional fields
    const snapshotWithFront: RecordedBikeSnapshot = {
      ...SAMPLE_BIKE_SNAPSHOT,
      frontTire: {
        id: '10000000-0000-4000-8000-000000000007',
        brand: 'Maxxis',
        model: 'Torch',
        sizeLabel: '20 x 1.85',
        effectiveCircumferenceMm: 1570.73,
        effectiveDiameterIn: 19.68,
      },
    };
    const defaultRound = TimeTrialRound.recordOnlineRound(
      {
        blockId,
        athleteId,
        roundNumber: 2,
        timeMs: 31900,
        bikeSetupId: null,
        bikeSnapshot: snapshotWithFront,
        visibility: Visibility.PRIVATE,
        recordedBy,
      },
      clock,
    );
    expect(defaultRound.reactionTimeMs).toBeNull();
    expect(defaultRound.restSeconds).toBeNull();
    expect(defaultRound.splits).toBeNull();
    expect(defaultRound.bikeSetupId).toBeNull();
    expect(Object.isFrozen(defaultRound.bikeSnapshot.frontTire)).toBe(true);
    expect(defaultRound.recordedAt.toISOString()).toBe('2026-04-02T14:35:00.000Z');
    expect(TimeTrialRound.restore(defaultRound.toSnapshot()).splits).toBeNull();
  });

  it('[TT-RND-02] should reject timeMs <= 0, floating point (32.5) or NaN with INVALID_TIME_MS', () => {
    for (const badTimeMs of [0, -100, 32.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() =>
        TimeTrialRound.recordOnlineRound(
          {
            blockId,
            athleteId,
            roundNumber: 1,
            timeMs: badTimeMs,
            bikeSetupId: null,
            bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
            visibility: Visibility.ORGANIZATION,
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_TIME_MS' }));
    }
  });

  it('[TT-RND-03] should reject invalid roundNumber (<= 0, float), reactionTimeMs (<= 0, float), restSeconds (< 0, float), blank IDs or invalid recordedAt with INVALID_ROUND', () => {
    for (const badRoundNumber of [0, -1, 1.5]) {
      expect(() =>
        TimeTrialRound.recordOnlineRound(
          {
            blockId,
            athleteId,
            roundNumber: badRoundNumber,
            timeMs: 30000,
            bikeSetupId: null,
            bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
            visibility: Visibility.ORGANIZATION,
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND' }));
    }

    for (const badReaction of [0, -5, 120.5]) {
      expect(() =>
        TimeTrialRound.recordOnlineRound(
          {
            blockId,
            athleteId,
            roundNumber: 1,
            timeMs: 30000,
            reactionTimeMs: badReaction,
            bikeSetupId: null,
            bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
            visibility: Visibility.ORGANIZATION,
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND' }));
    }

    for (const badRest of [-1, 60.5]) {
      expect(() =>
        TimeTrialRound.recordOnlineRound(
          {
            blockId,
            athleteId,
            roundNumber: 1,
            timeMs: 30000,
            restSeconds: badRest,
            bikeSetupId: null,
            bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
            visibility: Visibility.ORGANIZATION,
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND' }));
    }

    expect(() =>
      TimeTrialRound.recordOnlineRound(
        {
          blockId: '  ',
          athleteId,
          roundNumber: 1,
          timeMs: 30000,
          bikeSetupId: null,
          bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
          visibility: Visibility.ORGANIZATION,
          recordedBy,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND' }));

    expect(() =>
      TimeTrialRound.recordOnlineRound(
        {
          blockId,
          athleteId,
          roundNumber: 1,
          timeMs: 30000,
          bikeSetupId: '   ',
          bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
          visibility: Visibility.ORGANIZATION,
          recordedBy,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND' }));

    expect(() =>
      TimeTrialRound.recordOnlineRound(
        {
          blockId,
          athleteId,
          roundNumber: 1,
          timeMs: 30000,
          bikeSetupId: null,
          bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
          visibility: Visibility.ORGANIZATION,
          recordedAt: new Date('invalid-date'),
          recordedBy,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND' }));
  });

  it('[TT-RND-04] should reject empty splits array, > 10 splits, blank/long label, non-increasing split times or split > round timeMs with INVALID_SPLITS', () => {
    const badSplitsCases = [
      [],
      Array.from({ length: 11 }, (_, i) => ({
        label: `S${i + 1}`,
        timeMs: (i + 1) * 1000,
      })),
      [{ label: '   ', timeMs: 3000 }],
      [{ label: 'x'.repeat(41), timeMs: 3000 }],
      [{ label: 'Holeshot', timeMs: 0 }],
      [{ label: 'Holeshot', timeMs: 3120.5 }],
      [
        { label: 'S1', timeMs: 5000 },
        { label: 'S2', timeMs: 4900 },
      ],
      [
        { label: 'S1', timeMs: 5000 },
        { label: 'S2', timeMs: 5000 },
      ],
      [{ label: 'Beyond Finish', timeMs: 35000 }],
    ];

    for (const badSplits of badSplitsCases) {
      expect(() =>
        TimeTrialRound.recordOnlineRound(
          {
            blockId,
            athleteId,
            roundNumber: 1,
            timeMs: 30000,
            splits: badSplits,
            bikeSetupId: null,
            bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
            visibility: Visibility.ORGANIZATION,
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_SPLITS' }));
    }
  });

  it('[TT-RND-05] [TT-RND-06] [TT-RND-07] should invalidate a valid round trimming reason, reject re-invalidation (409) and reject blank/>255 reason (422)', () => {
    const round = TimeTrialRound.recordOnlineRound(
      {
        blockId,
        athleteId,
        roundNumber: 1,
        timeMs: 32000,
        bikeSetupId: null,
        bikeSnapshot: SAMPLE_BIKE_SNAPSHOT,
        visibility: Visibility.ORGANIZATION,
        recordedBy,
      },
      clock,
    );

    // TT-RND-07: blank or > 255 chars reason
    expect(() => round.invalidateRound('   ')).toThrow(
      expect.objectContaining({ code: 'INVALID_INVALIDATION_REASON' }),
    );
    expect(() => round.invalidateRound('x'.repeat(256))).toThrow(
      expect.objectContaining({ code: 'INVALID_INVALIDATION_REASON' }),
    );

    // TT-RND-05: valid invalidation
    round.invalidateRound('  Caída en peralte 2  ');
    expect(round.isValid).toBe(false);
    expect(round.invalidationReason).toBe('Caída en peralte 2');

    // TT-RND-06: second invalidation attempt -> 409 ROUND_ALREADY_INVALIDATED
    expect(() => round.invalidateRound('Otro motivo')).toThrow(
      expect.objectContaining({ code: 'ROUND_ALREADY_INVALIDATED' }),
    );
  });
});
