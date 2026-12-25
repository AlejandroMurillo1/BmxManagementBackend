import type { OrganizationType } from '../../../iam';
import type {
  CoachFatigueAlertRecord,
  GroupPersonalRecordEntry,
} from '../../domain/repositories/analytics-query.repository.interface';
import type { AttendanceCountsSample } from '../../domain/services/attendance-rate-calculator.service';

export interface CoachDashboardView {
  readonly organizationId: string;
  readonly organizationType: OrganizationType;
  readonly windowDays: number;
  readonly windowStart: Date;
  readonly windowEnd: Date;
  readonly activeAthletesCount: number;
  readonly sessionsInWindowCount: number;
  readonly groupAttendanceRatePct: number | null;
  readonly attendanceCounts: AttendanceCountsSample;
  readonly fatigueAlerts: CoachFatigueAlertRecord[];
  readonly validRoundsInWindowCount: number;
  readonly recentGroupPersonalRecords: GroupPersonalRecordEntry[];
}
