import { FixedClock } from '../../../../shared/testing/fixed-clock';
import {
  type AthleteReadScope,
  MembershipRole,
  type OrganizationAccess,
  OrganizationType,
} from '../../../iam';
import type { PhysicalFacade } from '../../../physical';
import type { AnalyticsQueryRepository } from '../../domain/repositories/analytics-query.repository.interface';
import { AttendanceRateCalculatorService } from '../../domain/services/attendance-rate-calculator.service';
import {
  aCoachDashboardMetricsRecord,
  anAthleteDashboardMetricsRecord,
} from '../../testing/analytics.fixtures';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  const clock = new FixedClock('2026-04-15T12:00:00.000Z');
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const ownerScope: AthleteReadScope = { kind: 'OWNER' };
  const coachAccess: OrganizationAccess = {
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    organizationType: OrganizationType.CLUB,
    roles: [MembershipRole.COACH],
  };

  let queryRepo: jest.Mocked<AnalyticsQueryRepository>;
  let physicalFacade: jest.Mocked<
    Pick<PhysicalFacade, 'getLatestBodyWeight' | 'getLatestOneRms'>
  >;
  let service: DashboardService;

  beforeEach(() => {
    queryRepo = {
      getEvolutionCurve: jest.fn(),
      getPersonalRecords: jest.fn(),
      getBlockRoundsForRecovery: jest.fn(),
      getOrganizationLeaderboard: jest.fn(),
      getAthleteDashboardMetrics: jest.fn(),
      getCoachDashboardMetrics: jest.fn(),
    };
    physicalFacade = {
      getLatestBodyWeight: jest.fn(),
      getLatestOneRms: jest.fn(),
    };
    service = new DashboardService(
      queryRepo,
      new AttendanceRateCalculatorService(),
      physicalFacade as unknown as PhysicalFacade,
      clock,
    );
  });

  it('[AN-SVC-06] should compute getAthleteDashboard with PRESENT=4, ABSENT=1, INJURED=2 -> attendanceRatePct = 80 and integrate PhysicalFacade summaries', async () => {
    queryRepo.getAthleteDashboardMetrics.mockResolvedValue(
      anAthleteDashboardMetricsRecord({
        attendanceCounts: {
          presentCount: 4,
          absentCount: 1,
          injuredCount: 2,
          excusedCount: 0,
        },
      }),
    );
    physicalFacade.getLatestBodyWeight.mockResolvedValue({
      weightKg: 70,
      recordedAt: '2026-04-10',
    });
    physicalFacade.getLatestOneRms.mockResolvedValue([
      {
        exerciseId: '40000000-0000-4000-8000-000000000001',
        exerciseName: 'Sentadilla Trasera',
        weightKg: 140,
        relativeStrengthRatio: 2,
        isVerified: true,
        recordedAt: '2026-04-12',
      },
    ]);

    const dashboard = await service.getAthleteDashboard(athleteId, ownerScope);

    expect(dashboard.windowDays).toBe(30);
    expect(dashboard.attendanceRatePct).toBe(80);
    expect(dashboard.trainingLoad.totalSrpeLoad).toBe(1680);
    expect(dashboard.latestBodyWeight).toEqual({
      weightKg: 70,
      recordedAt: '2026-04-10',
    });
    expect(dashboard.latestOneRms[0]?.relativeStrengthRatio).toBe(2);
    expect(physicalFacade.getLatestBodyWeight).toHaveBeenCalledWith(
      athleteId,
      '2026-04-15',
    );
  });

  it('[AN-SVC-07] should return attendanceRatePct = null when PRESENT=0 and ABSENT=0 (EXCUSED=2) and reject window days outside 7..365', async () => {
    queryRepo.getAthleteDashboardMetrics.mockResolvedValue(
      anAthleteDashboardMetricsRecord({
        attendanceCounts: {
          presentCount: 0,
          absentCount: 0,
          injuredCount: 0,
          excusedCount: 2,
        },
      }),
    );
    physicalFacade.getLatestBodyWeight.mockResolvedValue(null);
    physicalFacade.getLatestOneRms.mockResolvedValue([]);

    const dashboard = await service.getAthleteDashboard(athleteId, ownerScope, 14);
    expect(dashboard.windowDays).toBe(14);
    expect(dashboard.attendanceRatePct).toBeNull();

    for (const invalidDays of [6, 366, 14.5]) {
      await expect(
        service.getAthleteDashboard(athleteId, ownerScope, invalidDays),
      ).rejects.toMatchObject({ code: 'INVALID_WINDOW_DAYS' });
    }
  });

  it('[AN-SVC-08] should compute getCoachOrganizationDashboard with group attendance rate and 7-day fatigueAlertSince, rejecting non-staff roles', async () => {
    queryRepo.getCoachDashboardMetrics.mockResolvedValue(
      aCoachDashboardMetricsRecord(),
    );

    const coachDashboard = await service.getCoachOrganizationDashboard(coachAccess);

    expect(coachDashboard.organizationId).toBe(coachAccess.organizationId);
    expect(coachDashboard.organizationType).toBe(OrganizationType.CLUB);
    expect(coachDashboard.windowDays).toBe(30);
    expect(coachDashboard.activeAthletesCount).toBe(8);
    expect(coachDashboard.groupAttendanceRatePct).toBe(90); // 72 / (72 + 8) * 100
    expect(coachDashboard.fatigueAlerts).toHaveLength(1);
    expect(queryRepo.getCoachDashboardMetrics).toHaveBeenCalledWith({
      organizationId: coachAccess.organizationId,
      organizationType: OrganizationType.CLUB,
      windowStart: new Date('2026-03-16T12:00:00.000Z'),
      windowEnd: new Date('2026-04-15T12:00:00.000Z'),
      fatigueAlertSince: new Date('2026-04-08T12:00:00.000Z'),
    });

    await expect(
      service.getCoachOrganizationDashboard({
        ...coachAccess,
        roles: [MembershipRole.ATHLETE],
      }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_ORG_ROLE' });
  });
});
