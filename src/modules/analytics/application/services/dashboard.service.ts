import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import {
  type AthleteReadScope,
  MembershipRole,
  type OrganizationAccess,
} from '../../../iam';
import { PhysicalFacade } from '../../../physical';
import { AnalyticsErrors } from '../../domain/errors/analytics.errors';
import {
  ANALYTICS_QUERY_REPOSITORY,
  type AnalyticsQueryRepository,
} from '../../domain/repositories/analytics-query.repository.interface';
import { AttendanceRateCalculatorService } from '../../domain/services/attendance-rate-calculator.service';
import type { AthleteDashboardView } from '../views/athlete-dashboard.view';
import type { CoachDashboardView } from '../views/coach-dashboard.view';
import { toAnalyticsVisibilityScope } from './visibility-scope.mapper';

const DEFAULT_DASHBOARD_WINDOW_DAYS = 30;
const MIN_DASHBOARD_WINDOW_DAYS = 7;
const MAX_DASHBOARD_WINDOW_DAYS = 365;
const FATIGUE_ALERT_LOOKBACK_DAYS = 7;
const MS_PER_DAY = 86_400_000;

@Injectable()
export class DashboardService {
  constructor(
    @Inject(ANALYTICS_QUERY_REPOSITORY)
    private readonly queryRepo: AnalyticsQueryRepository,
    private readonly attendanceRateCalculator: AttendanceRateCalculatorService,
    private readonly physicalFacade: PhysicalFacade,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async getAthleteDashboard(
    athleteId: string,
    readScope: AthleteReadScope,
    days?: number,
  ): Promise<AthleteDashboardView> {
    const visibilityScope = toAnalyticsVisibilityScope(readScope);
    const { windowDays, windowStart, windowEnd } = this.resolveWindow(days);
    const referenceCalendarDate = windowEnd.toISOString().slice(0, 10);

    const [metrics, latestBodyWeight, latestOneRms] = await Promise.all([
      this.queryRepo.getAthleteDashboardMetrics({
        athleteId,
        visibilityScope,
        windowStart,
        windowEnd,
      }),
      this.physicalFacade.getLatestBodyWeight(athleteId, referenceCalendarDate),
      this.physicalFacade.getLatestOneRms(athleteId),
    ]);

    const attendanceRatePct =
      this.attendanceRateCalculator.computeAttendanceRatePct(
        metrics.attendanceCounts,
      );

    return {
      athleteId,
      windowDays,
      windowStart,
      windowEnd,
      attendanceRatePct,
      attendanceCounts: metrics.attendanceCounts,
      trainingLoad: metrics.trainingLoad,
      validRoundsInWindowCount: metrics.validRoundsInWindowCount,
      recentPersonalRecords: metrics.recentPersonalRecords,
      latestBodyWeight,
      latestOneRms,
    };
  }

  async getCoachOrganizationDashboard(
    orgAccess: OrganizationAccess,
    days?: number,
  ): Promise<CoachDashboardView> {
    const isStaff =
      orgAccess.roles.includes(MembershipRole.COACH) ||
      orgAccess.roles.includes(MembershipRole.PRESIDENT);
    if (!isStaff) {
      throw AnalyticsErrors.insufficientOrgRole();
    }

    const { windowDays, windowStart, windowEnd } = this.resolveWindow(days);
    const fatigueAlertSince = new Date(
      windowEnd.getTime() - FATIGUE_ALERT_LOOKBACK_DAYS * MS_PER_DAY,
    );

    const metrics = await this.queryRepo.getCoachDashboardMetrics({
      organizationId: orgAccess.organizationId,
      organizationType: orgAccess.organizationType,
      windowStart,
      windowEnd,
      fatigueAlertSince,
    });

    const groupAttendanceRatePct =
      this.attendanceRateCalculator.computeAttendanceRatePct(
        metrics.attendanceCounts,
      );

    return {
      organizationId: orgAccess.organizationId,
      organizationType: orgAccess.organizationType,
      windowDays,
      windowStart,
      windowEnd,
      activeAthletesCount: metrics.activeAthletesCount,
      sessionsInWindowCount: metrics.sessionsInWindowCount,
      groupAttendanceRatePct,
      attendanceCounts: metrics.attendanceCounts,
      fatigueAlerts: metrics.fatigueAlerts,
      validRoundsInWindowCount: metrics.validRoundsInWindowCount,
      recentGroupPersonalRecords: metrics.recentGroupPersonalRecords,
    };
  }

  private resolveWindow(days?: number): {
    windowDays: number;
    windowStart: Date;
    windowEnd: Date;
  } {
    const windowDays = days ?? DEFAULT_DASHBOARD_WINDOW_DAYS;
    if (
      !Number.isInteger(windowDays) ||
      windowDays < MIN_DASHBOARD_WINDOW_DAYS ||
      windowDays > MAX_DASHBOARD_WINDOW_DAYS
    ) {
      throw AnalyticsErrors.invalidWindowDays();
    }

    const windowEnd = new Date(this.clock.now().getTime());
    const windowStart = new Date(windowEnd.getTime() - windowDays * MS_PER_DAY);
    return { windowDays, windowStart, windowEnd };
  }
}
