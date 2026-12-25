import { type BikeSnapshotV1, WheelClass } from '../../equipment';
import { Gender } from '../../iam';
import { TimingMethod } from '../../timetrials';
import type {
  AthleteDashboardMetricsRecord,
  CoachDashboardMetricsRecord,
  EvolutionPointRecord,
  LeaderboardEntryRecord,
  PersonalRecordEntry,
} from '../domain/repositories/analytics-query.repository.interface';

const DEFAULT_RECORDED_AT = new Date('2026-04-10T14:00:00.000Z');

export const ANALYTICS_CALI_TRACK_ID = '20000000-0000-4000-8000-000000000001';
export const ANALYTICS_HOLESHOT_TEST_TYPE_ID = '30000000-0000-4000-8000-000000000002';

export function anAnalyticsBikeSnapshot(
  overrides: Partial<BikeSnapshotV1> = {},
): BikeSnapshotV1 {
  return Object.freeze({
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
    capturedAt: '2026-04-10T14:00:00.000Z',
    ...overrides,
  });
}

export function anEvolutionPointRecord(
  overrides: Partial<EvolutionPointRecord> = {},
): EvolutionPointRecord {
  return {
    roundId: '61000000-0000-4000-8000-000000000001',
    blockId: '41000000-0000-4000-8000-000000000001',
    sessionId: '550e8400-e29b-41d4-a716-446655440041',
    trackId: ANALYTICS_CALI_TRACK_ID,
    trackName: 'Pista Challenger Cali',
    testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
    testTypeName: 'Holeshot',
    roundNumber: 1,
    timeMs: 3180,
    reactionTimeMs: 142,
    timingMethod: TimingMethod.PHOTOCELL,
    bikeSetupId: '550e8400-e29b-41d4-a716-446655440099',
    recordedAt: DEFAULT_RECORDED_AT,
    ...overrides,
  };
}

export function aPersonalRecordEntry(
  overrides: Partial<PersonalRecordEntry> = {},
): PersonalRecordEntry {
  return {
    trackId: ANALYTICS_CALI_TRACK_ID,
    trackName: 'Pista Challenger Cali',
    testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
    testTypeName: 'Holeshot',
    roundId: '61000000-0000-4000-8000-000000000001',
    timeMs: 3150,
    reactionTimeMs: 140,
    timingMethod: TimingMethod.PHOTOCELL,
    recordedAt: DEFAULT_RECORDED_AT,
    bikeSnapshot: anAnalyticsBikeSnapshot(),
    ...overrides,
  };
}

export function aLeaderboardEntryRecord(
  overrides: Partial<LeaderboardEntryRecord> = {},
): LeaderboardEntryRecord {
  return {
    rank: 1,
    athleteId: '550e8400-e29b-41d4-a716-446655440011',
    fullName: 'Mariana Pajón',
    gender: Gender.FEMALE,
    category: 'Elite Women',
    roundId: '61000000-0000-4000-8000-000000000001',
    bestTimeMs: 3150,
    reactionTimeMs: 140,
    timingMethod: TimingMethod.PHOTOCELL,
    recordedAt: DEFAULT_RECORDED_AT,
    bikeSnapshot: anAnalyticsBikeSnapshot(),
    ...overrides,
  };
}

export function anAthleteDashboardMetricsRecord(
  overrides: Partial<AthleteDashboardMetricsRecord> = {},
): AthleteDashboardMetricsRecord {
  return {
    attendanceCounts: {
      presentCount: 4,
      absentCount: 1,
      injuredCount: 2,
      excusedCount: 0,
    },
    trainingLoad: {
      totalSrpeLoad: 1680,
      averageRpeFatigue: 7,
      presentSessionsCount: 4,
    },
    validRoundsInWindowCount: 12,
    recentPersonalRecords: [aPersonalRecordEntry()],
    ...overrides,
  };
}

export function aCoachDashboardMetricsRecord(
  overrides: Partial<CoachDashboardMetricsRecord> = {},
): CoachDashboardMetricsRecord {
  return {
    activeAthletesCount: 8,
    sessionsInWindowCount: 10,
    attendanceCounts: {
      presentCount: 72,
      absentCount: 8,
      injuredCount: 2,
      excusedCount: 3,
    },
    fatigueAlerts: [
      {
        athleteId: '550e8400-e29b-41d4-a716-446655440011',
        fullName: 'Carlos Ramírez',
        sessionId: '550e8400-e29b-41d4-a716-446655440041',
        sessionTitle: 'Partidor Potencia Máxima',
        scheduledAt: DEFAULT_RECORDED_AT,
        rpeFatigue: 9,
      },
    ],
    validRoundsInWindowCount: 64,
    recentGroupPersonalRecords: [
      {
        athleteId: '550e8400-e29b-41d4-a716-446655440011',
        fullName: 'Carlos Ramírez',
        trackId: ANALYTICS_CALI_TRACK_ID,
        trackName: 'Pista Challenger Cali',
        testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
        testTypeName: 'Holeshot',
        roundId: '61000000-0000-4000-8000-000000000001',
        timeMs: 3090,
        timingMethod: TimingMethod.PHOTOCELL,
        recordedAt: DEFAULT_RECORDED_AT,
      },
    ],
    ...overrides,
  };
}
