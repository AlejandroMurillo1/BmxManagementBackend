import {
  type AthleteAccessContextValue,
  Gender,
  MembershipRole,
  type OrganizationAccess,
  OrganizationType,
} from '../../../iam';
import { TimingMethod } from '../../../timetrials';
import type { AthleteAnalyticsService } from '../../application/services/athlete-analytics.service';
import type { DashboardService } from '../../application/services/dashboard.service';
import type { LeaderboardService } from '../../application/services/leaderboard.service';
import {
  aCoachDashboardMetricsRecord,
  aLeaderboardEntryRecord,
  ANALYTICS_CALI_TRACK_ID,
  ANALYTICS_HOLESHOT_TEST_TYPE_ID,
  anAthleteDashboardMetricsRecord,
  anEvolutionPointRecord,
  aPersonalRecordEntry,
} from '../../testing/analytics.fixtures';
import { LeaderboardQueryDto } from '../dto/leaderboard-query.dto';
import { AnalyticsController } from './analytics.controller';

describe('AnalyticsController', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const blockId = '41000000-0000-4000-8000-000000000001';
  const orgId = '550e8400-e29b-41d4-a716-446655440021';

  const athleteAccess: AthleteAccessContextValue = {
    athleteProfileId: athleteId,
    scope: { kind: 'OWNER' },
  };
  const orgAccess: OrganizationAccess = {
    organizationId: orgId,
    organizationType: OrganizationType.CLUB,
    roles: [MembershipRole.COACH],
  };

  it('should delegate evolution, prs, recovery, leaderboard, athlete dashboard and coach dashboard endpoints mapping views to response DTOs', async () => {
    const evoPoint = anEvolutionPointRecord();
    const prEntry = aPersonalRecordEntry();
    const lbEntry = aLeaderboardEntryRecord();
    const athleteMetrics = anAthleteDashboardMetricsRecord();
    const coachMetrics = aCoachDashboardMetricsRecord();

    const athleteAnalyticsService: jest.Mocked<
      Pick<
        AthleteAnalyticsService,
        | 'getAthleteEvolutionCurve'
        | 'getAthletePersonalRecords'
        | 'analyzeAthleteBlockRecovery'
      >
    > = {
      getAthleteEvolutionCurve: jest.fn().mockResolvedValue([evoPoint]),
      getAthletePersonalRecords: jest.fn().mockResolvedValue([prEntry]),
      analyzeAthleteBlockRecovery: jest.fn().mockResolvedValue({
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
      }),
    };

    const leaderboardService: jest.Mocked<
      Pick<LeaderboardService, 'getOrganizationLeaderboard'>
    > = {
      getOrganizationLeaderboard: jest.fn().mockResolvedValue({
        items: [lbEntry],
        total: 1,
        limit: 50,
        offset: 0,
      }),
    };

    const dashboardService: jest.Mocked<
      Pick<
        DashboardService,
        'getAthleteDashboard' | 'getCoachOrganizationDashboard'
      >
    > = {
      getAthleteDashboard: jest.fn().mockResolvedValue({
        athleteId,
        windowDays: 30,
        windowStart: new Date('2026-03-16T12:00:00.000Z'),
        windowEnd: new Date('2026-04-15T12:00:00.000Z'),
        attendanceRatePct: 80,
        ...athleteMetrics,
        latestBodyWeight: { weightKg: 70, recordedAt: '2026-04-10' },
        latestOneRms: [],
      }),
      getCoachOrganizationDashboard: jest.fn().mockResolvedValue({
        organizationId: orgId,
        organizationType: OrganizationType.CLUB,
        windowDays: 30,
        windowStart: new Date('2026-03-16T12:00:00.000Z'),
        windowEnd: new Date('2026-04-15T12:00:00.000Z'),
        groupAttendanceRatePct: 90,
        ...coachMetrics,
      }),
    };

    const controller = new AnalyticsController(
      athleteAnalyticsService as unknown as AthleteAnalyticsService,
      leaderboardService as unknown as LeaderboardService,
      dashboardService as unknown as DashboardService,
    );

    // 1. Evolution (full + minimal)
    const evoFull = await controller.getAthleteEvolutionCurve(
      athleteId,
      athleteAccess,
      {
        trackId: ANALYTICS_CALI_TRACK_ID,
        testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
        timingMethod: TimingMethod.PHOTOCELL,
        from: '2026-04-01T00:00:00.000Z',
        to: '2026-04-15T23:59:59.000Z',
      },
    );
    expect(evoFull).toHaveLength(1);
    expect(evoFull[0]?.roundId).toBe(evoPoint.roundId);
    await controller.getAthleteEvolutionCurve(athleteId, athleteAccess, {});

    // 2. PRs (full + minimal)
    const prsFull = await controller.getAthletePersonalRecords(
      athleteId,
      athleteAccess,
      {
        trackId: ANALYTICS_CALI_TRACK_ID,
        testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      },
    );
    expect(prsFull).toHaveLength(1);
    expect(prsFull[0]?.timeMs).toBe(3150);
    await controller.getAthletePersonalRecords(athleteId, athleteAccess, {});

    // 3. Recovery
    const recovery = await controller.analyzeAthleteBlockRecovery(
      athleteId,
      blockId,
      athleteAccess,
    );
    expect(recovery.bestRestBucket).toBe('120-239s');
    expect(recovery.transitions).toHaveLength(1);

    // 4. Leaderboard (full + minimal)
    const lbFullQuery = Object.assign(new LeaderboardQueryDto(), {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      gender: Gender.FEMALE,
      category: 'Elite Women',
      timingMethod: TimingMethod.PHOTOCELL,
      from: '2026-04-01T00:00:00.000Z',
      to: '2026-04-15T23:59:59.000Z',
    });
    const lbRes = await controller.getOrganizationLeaderboard(
      orgAccess,
      lbFullQuery,
    );
    expect(lbRes.total).toBe(1);
    expect(lbRes.items[0]?.rank).toBe(1);

    const lbMinQuery = Object.assign(new LeaderboardQueryDto(), {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
    });
    await controller.getOrganizationLeaderboard(orgAccess, lbMinQuery);

    // 5. Athlete Dashboard
    const athleteDash = await controller.getAthleteDashboard(
      athleteId,
      athleteAccess,
      { days: 30 },
    );
    expect(athleteDash.attendanceRatePct).toBe(80);
    expect(athleteDash.recentPersonalRecords).toHaveLength(1);

    // 6. Coach Dashboard
    const coachDash = await controller.getCoachOrganizationDashboard(orgAccess, {
      days: 14,
    });
    expect(coachDash.groupAttendanceRatePct).toBe(90);
    expect(coachDash.fatigueAlerts).toHaveLength(1);
    expect(coachDash.recentGroupPersonalRecords).toHaveLength(1);
  });
});
