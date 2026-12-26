import type {
  LatestBodyWeightSummary,
  LatestOneRmSummary,
} from '../../../physical';
import type {
  AthleteTrainingLoadMetrics,
  PersonalRecordEntry,
} from '../../domain/repositories/analytics-query.repository.interface';
import type { AttendanceCountsSample } from '../../domain/services/attendance-rate-calculator.service';

export interface AthleteDashboardView {
  readonly athleteId: string;
  readonly windowDays: number;
  readonly windowStart: Date;
  readonly windowEnd: Date;
  readonly attendanceRatePct: number | null;
  readonly attendanceCounts: AttendanceCountsSample;
  readonly trainingLoad: AthleteTrainingLoadMetrics;
  readonly validRoundsInWindowCount: number;
  readonly recentPersonalRecords: PersonalRecordEntry[];
  readonly latestBodyWeight: LatestBodyWeightSummary | null;
  readonly latestOneRms: LatestOneRmSummary[];
}
