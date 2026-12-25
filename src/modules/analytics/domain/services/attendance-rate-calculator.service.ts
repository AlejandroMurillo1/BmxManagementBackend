import { roundTo } from '../../../../shared/domain/rounding';
import { AnalyticsErrors } from '../errors/analytics.errors';

export interface AttendanceCountsSample {
  readonly presentCount: number;
  readonly absentCount: number;
  readonly injuredCount: number;
  readonly excusedCount: number;
}

export class AttendanceRateCalculatorService {
  computeAttendanceRatePct(counts: AttendanceCountsSample): number | null {
    for (const [field, val] of Object.entries(counts)) {
      if (!Number.isInteger(val) || val < 0) {
        throw AnalyticsErrors.invalidRoundSample(
          field,
          `${field} must be a non-negative integer`,
        );
      }
    }

    const denominator = counts.presentCount + counts.absentCount;
    if (denominator === 0) {
      return null;
    }

    return roundTo((counts.presentCount / denominator) * 100, 2);
  }
}
