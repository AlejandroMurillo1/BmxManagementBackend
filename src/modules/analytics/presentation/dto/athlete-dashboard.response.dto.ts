import { ApiProperty } from '@nestjs/swagger';
import type {
  LatestBodyWeightSummary,
  LatestOneRmSummary,
} from '../../../physical';
import type { AthleteDashboardView } from '../../application/views/athlete-dashboard.view';
import type { AthleteTrainingLoadMetrics } from '../../domain/repositories/analytics-query.repository.interface';
import type { AttendanceCountsSample } from '../../domain/services/attendance-rate-calculator.service';
import { PersonalRecordResponseDto } from './personal-record.response.dto';

export class AthleteDashboardResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  athleteId!: string;

  @ApiProperty({ type: Number })
  windowDays!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  windowStart!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  windowEnd!: string;

  @ApiProperty({ type: Number, nullable: true })
  attendanceRatePct!: number | null;

  @ApiProperty({ type: 'object', additionalProperties: true })
  attendanceCounts!: AttendanceCountsSample;

  @ApiProperty({ type: 'object', additionalProperties: true })
  trainingLoad!: AthleteTrainingLoadMetrics;

  @ApiProperty({ type: Number })
  validRoundsInWindowCount!: number;

  @ApiProperty({ type: [PersonalRecordResponseDto] })
  recentPersonalRecords!: PersonalRecordResponseDto[];

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  latestBodyWeight!: LatestBodyWeightSummary | null;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  latestOneRms!: LatestOneRmSummary[];

  static from(view: AthleteDashboardView): AthleteDashboardResponseDto {
    const dto = new AthleteDashboardResponseDto();
    dto.athleteId = view.athleteId;
    dto.windowDays = view.windowDays;
    dto.windowStart = view.windowStart.toISOString();
    dto.windowEnd = view.windowEnd.toISOString();
    dto.attendanceRatePct = view.attendanceRatePct;
    dto.attendanceCounts = view.attendanceCounts;
    dto.trainingLoad = view.trainingLoad;
    dto.validRoundsInWindowCount = view.validRoundsInWindowCount;
    dto.recentPersonalRecords = view.recentPersonalRecords.map((pr) =>
      PersonalRecordResponseDto.from(pr),
    );
    dto.latestBodyWeight = view.latestBodyWeight;
    dto.latestOneRms = view.latestOneRms;
    return dto;
  }
}
