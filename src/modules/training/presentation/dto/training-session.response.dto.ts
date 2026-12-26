import { ApiProperty } from '@nestjs/swagger';
import type { Paginated } from '../../../../shared/application/paginated';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import type {
  TrainingSessionDetailView,
  TrainingSessionSummaryView,
} from '../../application/views/training-session.view';
import { SessionStatus } from '../../domain/enums/session-status.enum';
import { SessionType } from '../../domain/enums/session-type.enum';
import { AttendanceResponseDto } from './attendance.response.dto';

export class TrainingSessionSummaryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  organizationId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cycleId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  trackId!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: SessionType })
  sessionType!: SessionType;

  @ApiProperty()
  scheduledAt!: string;

  @ApiProperty({ type: Number, nullable: true })
  durationMinutes!: number | null;

  @ApiProperty({ enum: Visibility })
  visibility!: Visibility;

  @ApiProperty({ enum: SessionStatus })
  status!: SessionStatus;

  @ApiProperty({ type: String, nullable: true })
  planNotes!: string | null;

  @ApiProperty({ type: String, nullable: true })
  coachSummary!: string | null;

  @ApiProperty()
  createdBy!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  static fromSummary(view: TrainingSessionSummaryView): TrainingSessionSummaryResponseDto {
    const dto = new TrainingSessionSummaryResponseDto();
    TrainingSessionSummaryResponseDto.populateSummaryFields(dto, view);
    return dto;
  }

  protected static populateSummaryFields(
    target: TrainingSessionSummaryResponseDto,
    view: TrainingSessionSummaryView,
  ): void {
    target.id = view.id;
    target.organizationId = view.organizationId;
    target.cycleId = view.cycleId;
    target.trackId = view.trackId;
    target.title = view.title;
    target.sessionType = view.sessionType;
    target.scheduledAt = view.scheduledAt.toISOString();
    target.durationMinutes = view.durationMinutes;
    target.visibility = view.visibility;
    target.status = view.status;
    target.planNotes = view.planNotes;
    target.coachSummary = view.coachSummary;
    target.createdBy = view.createdBy;
    target.createdAt = view.createdAt.toISOString();
    target.updatedAt = view.updatedAt.toISOString();
  }
}

export class TrainingSessionResponseDto extends TrainingSessionSummaryResponseDto {
  @ApiProperty({ type: [AttendanceResponseDto] })
  attendances!: AttendanceResponseDto[];

  static fromDetail(view: TrainingSessionDetailView): TrainingSessionResponseDto {
    const dto = new TrainingSessionResponseDto();
    TrainingSessionSummaryResponseDto.populateSummaryFields(dto, view);
    dto.attendances = view.attendances.map((att) => AttendanceResponseDto.from(att));
    return dto;
  }
}

export class PaginatedTrainingSessionsResponseDto {
  @ApiProperty({ type: [TrainingSessionSummaryResponseDto] })
  items!: TrainingSessionSummaryResponseDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  offset!: number;

  static from(
    page: Paginated<TrainingSessionSummaryView>,
  ): PaginatedTrainingSessionsResponseDto {
    const dto = new PaginatedTrainingSessionsResponseDto();
    dto.items = page.items.map((item) =>
      TrainingSessionSummaryResponseDto.fromSummary(item),
    );
    dto.total = page.total;
    dto.limit = page.limit;
    dto.offset = page.offset;
    return dto;
  }
}
