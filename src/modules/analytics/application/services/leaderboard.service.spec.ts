import {
  Gender,
  MembershipRole,
  type OrganizationAccess,
  OrganizationType,
} from '../../../iam';
import { TimingMethod } from '../../../timetrials';
import type { AnalyticsQueryRepository } from '../../domain/repositories/analytics-query.repository.interface';
import {
  ANALYTICS_CALI_TRACK_ID,
  ANALYTICS_HOLESHOT_TEST_TYPE_ID,
  aLeaderboardEntryRecord,
} from '../../testing/analytics.fixtures';
import { LeaderboardService } from './leaderboard.service';

describe('LeaderboardService', () => {
  const clubAccess: OrganizationAccess = {
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    organizationType: OrganizationType.CLUB,
    roles: [MembershipRole.ATHLETE],
  };
  const selectionAccess: OrganizationAccess = {
    organizationId: '550e8400-e29b-41d4-a716-446655440022',
    organizationType: OrganizationType.SELECTION,
    roles: [MembershipRole.COACH],
  };

  let queryRepo: jest.Mocked<AnalyticsQueryRepository>;
  let service: LeaderboardService;

  beforeEach(() => {
    queryRepo = {
      getEvolutionCurve: jest.fn(),
      getPersonalRecords: jest.fn(),
      getBlockRoundsForRecovery: jest.fn(),
      getOrganizationLeaderboard: jest.fn(),
      getAthleteDashboardMetrics: jest.fn(),
      getCoachDashboardMetrics: jest.fn(),
    };
    service = new LeaderboardService(queryRepo);
  });

  it('[AN-SVC-05] should pass organizationType (CLUB vs SELECTION) from OrgAccessContext, default limit=50/offset=0, and return Paginated leaderboard', async () => {
    const entry = aLeaderboardEntryRecord();
    queryRepo.getOrganizationLeaderboard.mockResolvedValue({
      items: [entry],
      total: 1,
    });

    const clubPage = await service.getOrganizationLeaderboard(clubAccess, {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      gender: Gender.FEMALE,
      category: 'Junior',
      timingMethod: TimingMethod.PHOTOCELL,
      from: new Date('2026-04-01T00:00:00.000Z'),
      to: new Date('2026-04-15T23:59:59.000Z'),
    });

    expect(clubPage).toEqual({
      items: [entry],
      total: 1,
      limit: 50,
      offset: 0,
    });
    expect(queryRepo.getOrganizationLeaderboard).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: clubAccess.organizationId,
        organizationType: OrganizationType.CLUB,
        limit: 50,
        offset: 0,
      }),
    );

    await service.getOrganizationLeaderboard(selectionAccess, {
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      limit: 10,
      offset: 5,
    });
    expect(queryRepo.getOrganizationLeaderboard).toHaveBeenLastCalledWith({
      organizationId: selectionAccess.organizationId,
      organizationType: OrganizationType.SELECTION,
      trackId: ANALYTICS_CALI_TRACK_ID,
      testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
      limit: 10,
      offset: 5,
    });
  });

  it('[AN-SVC-05] should reject empty roles with INSUFFICIENT_ORG_ROLE and inverted date range with INVALID_DATE_RANGE', async () => {
    await expect(
      service.getOrganizationLeaderboard(
        { ...clubAccess, roles: [] },
        {
          trackId: ANALYTICS_CALI_TRACK_ID,
          testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
        },
      ),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_ORG_ROLE' });

    await expect(
      service.getOrganizationLeaderboard(clubAccess, {
        trackId: ANALYTICS_CALI_TRACK_ID,
        testTypeId: ANALYTICS_HOLESHOT_TEST_TYPE_ID,
        from: new Date('2026-04-20T00:00:00.000Z'),
        to: new Date('2026-04-10T00:00:00.000Z'),
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });
  });
});
