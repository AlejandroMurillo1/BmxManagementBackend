import type { AthleteReadScope } from '../../../iam';
import { TimingMethod } from '../../../timetrials';
import type { AnalyticsQueryRepository } from '../../domain/repositories/analytics-query.repository.interface';
import { RecoveryAnalyzerService } from '../../domain/services/recovery-analyzer.service';
import {
  ANALYTICS_CALI_TRACK_ID,
  ANALYTICS_HOLESHOT_TEST_TYPE_ID,
  anEvolutionPointRecord,
  aPersonalRecordEntry,
} from '../../testing/analytics.fixtures';
import { AthleteAnalyticsService } from './athlete-analytics.service';

describe('AthleteAnalyticsService', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const clubId = '550e8400-e29b-41d4-a716-446655440021';
  const blockId = '41000000-0000-4000-8000-000000000001';

  const ownerScope: AthleteReadScope = { kind: 'OWNER' };
  const clubStaffScope: AthleteReadScope = {
    kind: 'STAFF',
    allOrigins: false,
    originOrganizationIds: [clubId],
  };

  let queryRepo: jest.Mocked<AnalyticsQueryRepository>;
  let service: AthleteAnalyticsService;

  beforeEach(() => {
    queryRepo = {
      getEvolutionCurve: jest.fn(),
      getPersonalRecords: jest.fn(),
      getBlockRoundsForRecovery: jest.fn(),
      getOrganizationLeaderboard: jest.fn(),
      getAthleteDashboardMetrics: jest.fn(),
      getCoachDashboardMetrics: jest.fn(),
    };
    service = new AthleteAnalyticsService(
      queryRepo,
      new RecoveryAnalyzerService(),
    );
  });

  it('[AN-SVC-01] should map OWNER vs STAFF visibility scope and optional filters in getAthleteEvolutionCurve', async () => {
    const point = anEvolutionPointRecord();
    queryRepo.getEvolutionCurve.mockResolvedValue([point]);

    const from = new Date('2026-04-01T00:00:00.000Z');
    const to = new Date('2026-04-15T23:59:59.000Z');

    const ownerResult = await service.getAthleteEvolutionCurve(
      athleteId,
      ownerScope,
      {
        trackId: ANALYTICS_CALI_TRACK_ID,
        testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
        timingMethod: TimingMethod.PHOTOCELL,
        from,
        to,
      },
    );
    expect(ownerResult).toEqual([point]);
    expect(queryRepo.getEvolutionCurve).toHaveBeenCalledWith({
      athleteId,
      visibilityScope: {
        includePrivate: true,
        allOrigins: true,
        originOrganizationIds: [],
      },
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      timingMethod: TimingMethod.PHOTOCELL,
      from,
      to,
    });

    await service.getAthleteEvolutionCurve(athleteId, clubStaffScope, {});
    expect(queryRepo.getEvolutionCurve).toHaveBeenLastCalledWith({
      athleteId,
      visibilityScope: {
        includePrivate: false,
        allOrigins: false,
        originOrganizationIds: [clubId],
      },
    });
  });

  it('[AN-SVC-02] should reject inverted date range (from > to) with INVALID_DATE_RANGE and NONE scope with ATHLETE_ACCESS_DENIED', async () => {
    await expect(
      service.getAthleteEvolutionCurve(athleteId, ownerScope, {
        from: new Date('2026-04-20T00:00:00.000Z'),
        to: new Date('2026-04-10T00:00:00.000Z'),
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });

    await expect(
      service.getAthleteEvolutionCurve(athleteId, { kind: 'NONE' }, {}),
    ).rejects.toMatchObject({ code: 'ATHLETE_ACCESS_DENIED' });
  });

  it('[AN-SVC-03] should delegate getAthletePersonalRecords with mapped visibility scope and optional filters', async () => {
    const pr = aPersonalRecordEntry();
    queryRepo.getPersonalRecords.mockResolvedValue([pr]);

    const result = await service.getAthletePersonalRecords(
      athleteId,
      clubStaffScope,
      {
        trackId: ANALYTICS_CALI_TRACK_ID,
        testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      },
    );

    expect(result).toEqual([pr]);
    expect(queryRepo.getPersonalRecords).toHaveBeenCalledWith({
      athleteId,
      visibilityScope: {
        includePrivate: false,
        allOrigins: false,
        originOrganizationIds: [clubId],
      },
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
    });
  });

  it('[AN-SVC-04] should compute block recovery transitions when visible rounds exist and throw BLOCK_NOT_FOUND when empty', async () => {
    queryRepo.getBlockRoundsForRecovery.mockResolvedValueOnce([
      { roundId: 'r-1', roundNumber: 1, timeMs: 32000, restSeconds: null },
      { roundId: 'r-2', roundNumber: 2, timeMs: 31500, restSeconds: 180 },
    ]);

    const analysis = await service.analyzeAthleteBlockRecovery(
      athleteId,
      blockId,
      ownerScope,
    );
    expect(analysis).toEqual({
      athleteId,
      blockId,
      roundsCount: 2,
      transitions: [
        {
          fromRoundId: 'r-1',
          toRoundId: 'r-2',
          fromRoundNumber: 1,
          toRoundNumber: 2,
          restSeconds: 180,
          deltaMs: -500,
          deltaPct: -1.56,
        },
      ],
      bestRestBucket: '120-239s',
      avgDeltaMs: -500,
    });

    queryRepo.getBlockRoundsForRecovery.mockResolvedValueOnce([]);
    await expect(
      service.analyzeAthleteBlockRecovery(athleteId, blockId, clubStaffScope),
    ).rejects.toMatchObject({ code: 'BLOCK_NOT_FOUND' });
  });
});
