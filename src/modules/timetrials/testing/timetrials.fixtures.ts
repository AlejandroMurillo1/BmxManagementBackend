import { Visibility } from '../../../shared/domain/visibility.enum';
import { TestType, type TestTypeProps } from '../domain/entities/test-type.entity';
import {
  TimeTrialBlock,
  type TimeTrialBlockProps,
} from '../domain/entities/time-trial-block.entity';
import {
  TimeTrialRound,
  type TimeTrialRoundProps,
} from '../domain/entities/time-trial-round.entity';
import { Track, type TrackProps } from '../domain/entities/track.entity';
import { SurfaceType } from '../domain/enums/surface-type.enum';
import { TestTypeCategory } from '../domain/enums/test-type-category.enum';
import { TimingMethod } from '../domain/enums/timing-method.enum';
import { TrackCondition } from '../domain/enums/track-condition.enum';
import { WindCondition } from '../domain/enums/wind-condition.enum';
import type { RecordedBikeSnapshot } from '../domain/value-objects/recorded-bike-snapshot';

const DEFAULT_DATE = new Date('2026-04-02T14:00:00.000Z');

export const SEEDED_TRACK_CALI_ID = '20000000-0000-4000-8000-000000000001';
export const SEEDED_TEST_TYPE_FULL_LAP_ID = '30000000-0000-4000-8000-000000000001';
export const SEEDED_TEST_TYPE_HOLESHOT_ID = '30000000-0000-4000-8000-000000000002';

export function aRecordedBikeSnapshot(
  overrides: Partial<RecordedBikeSnapshot> = {},
): RecordedBikeSnapshot {
  return Object.freeze({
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
    capturedAt: '2026-04-02T14:00:00.000Z',
    ...overrides,
  });
}

export function aTrack(overrides: Partial<TrackProps> = {}): Track {
  return Track.restore({
    id: SEEDED_TRACK_CALI_ID,
    name: 'Pista Challenger Cali',
    city: 'Cali',
    lengthMeters: 385,
    surfaceType: SurfaceType.SOILTAC,
    isVerified: true,
    createdBy: null,
    createdAt: DEFAULT_DATE,
    ...overrides,
  });
}

export function aTestType(overrides: Partial<TestTypeProps> = {}): TestType {
  return TestType.restore({
    id: SEEDED_TEST_TYPE_FULL_LAP_ID,
    organizationId: null,
    name: 'Vuelta Completa',
    category: TestTypeCategory.FULL_LAP,
    distanceMeters: null,
    isSystemDefault: true,
    ...overrides,
  });
}

export function aTimeTrialBlock(
  overrides: Partial<TimeTrialBlockProps> = {},
): TimeTrialBlock {
  return TimeTrialBlock.restore({
    id: '41000000-0000-4000-8000-000000000001',
    sessionId: '550e8400-e29b-41d4-a716-446655440041',
    testTypeId: SEEDED_TEST_TYPE_HOLESHOT_ID,
    trackCondition: TrackCondition.DRY,
    windCondition: WindCondition.NONE,
    timingMethod: TimingMethod.PHOTOCELL,
    hasRivals: false,
    notes: null,
    createdBy: '550e8400-e29b-41d4-a716-446655440001',
    createdAt: DEFAULT_DATE,
    ...overrides,
  });
}

export function aTimeTrialRound(
  overrides: Partial<TimeTrialRoundProps> = {},
): TimeTrialRound {
  return TimeTrialRound.restore({
    id: '42000000-0000-4000-8000-000000000001',
    blockId: '41000000-0000-4000-8000-000000000001',
    athleteId: '550e8400-e29b-41d4-a716-446655440011',
    roundNumber: 1,
    timeMs: 32450,
    reactionTimeMs: 145,
    restSeconds: 180,
    splits: [{ label: 'Holeshot', timeMs: 3120 }],
    bikeSetupId: '550e8400-e29b-41d4-a716-446655440099',
    bikeSnapshot: aRecordedBikeSnapshot(),
    isValid: true,
    invalidationReason: null,
    visibility: Visibility.ORGANIZATION,
    recordedAt: DEFAULT_DATE,
    recordedBy: '550e8400-e29b-41d4-a716-446655440001',
    ...overrides,
  });
}
