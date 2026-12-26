import { ApiProperty } from '@nestjs/swagger';
import { OrganizationType } from '../../../iam';
import { TimingMethod } from '../../../timetrials';
import type { CoachDashboardView } from '../../application/views/coach-dashboard.view';
import type {
  CoachFatigueAlertRecord,
  GroupPersonalRecordEntry,
} from '../../domain/repositories/analytics-query.repository.interface';
import type { AttendanceCountsSample } from '../../domain/services/attendance-rate-calculator.service';

export class CoachFatigueAlertResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  athleteId!: string;

  @ApiProperty({ type: String })
  fullName!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ type: String })
  sessionTitle!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  scheduledAt!: string;

  @ApiProperty({ type: Number })
  rpeFatigue!: number;

  static from(alert: CoachFatigueAlertRecord): CoachFatigueAlertResponseDto {
    const dto = new CoachFatigueAlertResponseDto();
    dto.athleteId = alert.athleteId;
    dto.fullName = alert.fullName;
    dto.sessionId = alert.sessionId;
    dto.sessionTitle = alert.sessionTitle;
    dto.scheduledAt = alert.scheduledAt.toISOString();
    dto.rpeFatigue = alert.rpeFatigue;
    return dto;
  }
}

export class GroupPersonalRecordResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  athleteId!: string;

  @ApiProperty({ type: String })
  fullName!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  trackId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  trackName!: string | null;

  @ApiProperty({ type: String, format: 'uuid' })
  testTypeId!: string;

  @ApiProperty({ type: String })
  testTypeName!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  roundId!: string;

  @ApiProperty({ type: Number })
  timeMs!: number;

  @ApiProperty({ enum: TimingMethod })
  timingMethod!: TimingMethod;

  @ApiProperty({ type: String, format: 'date-time' })
  recordedAt!: string;

  static from(entry: GroupPersonalRecordEntry): GroupPersonalRecordResponseDto {
    const dto = new GroupPersonalRecordResponseDto();
    dto.athleteId = entry.athleteId;
    dto.fullName = entry.fullName;
    dto.trackId = entry.trackId;
    dto.trackName = entry.trackName;
    dto.testTypeId = entry.testTypeId;
    dto.testTypeName = entry.testTypeName;
    dto.roundId = entry.roundId;
    dto.timeMs = entry.timeMs;
    dto.timingMethod = entry.timingMethod;
    dto.recordedAt = entry.recordedAt.toISOString();
    return dto;
  }
}

export class CoachDashboardResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  organizationId!: string;

  @ApiProperty({ enum: OrganizationType })
  organizationType!: OrganizationType;

  @ApiProperty({ type: Number })
  windowDays!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  windowStart!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  windowEnd!: string;

  @ApiProperty({ type: Number })
  activeAthletesCount!: number;

  @ApiProperty({ type: Number })
  sessionsInWindowCount!: number;

  @ApiProperty({ type: Number, nullable: true })
  groupAttendanceRatePct!: number | null;

  @ApiProperty({ type: 'object', additionalProperties: true })
  attendanceCounts!: AttendanceCountsSample;

  @ApiProperty({ type: [CoachFatigueAlertResponseDto] })
  fatigueAlerts!: CoachFatigueAlertResponseDto[];

  @ApiProperty({ type: Number })
  validRoundsInWindowCount!: number;

  @ApiProperty({ type: [GroupPersonalRecordResponseDto] })
  recentGroupPersonalRecords!: GroupPersonalRecordResponseDto[];

  static from(view: CoachDashboardView): CoachDashboardResponseDto {
    const dto = new CoachDashboardResponseDto();
    dto.organizationId = view.organizationId;
    dto.organizationType = view.organizationType;
    dto.windowDays = view.windowDays;
    dto.windowStart = view.windowStart.toISOString();
    dto.windowEnd = view.windowEnd.toISOString();
    dto.activeAthletesCount = view.activeAthletesCount;
    dto.sessionsInWindowCount = view.sessionsInWindowCount;
    dto.groupAttendanceRatePct = view.groupAttendanceRatePct;
    dto.attendanceCounts = view.attendanceCounts;
    dto.fatigueAlerts = view.fatigueAlerts.map((a) =>
      CoachFatigueAlertResponseDto.from(a),
    );
    dto.validRoundsInWindowCount = view.validRoundsInWindowCount;
    dto.recentGroupPersonalRecords = view.recentGroupPersonalRecords.map((pr) =>
      GroupPersonalRecordResponseDto.from(pr),
    );
    return dto;
  }
}
