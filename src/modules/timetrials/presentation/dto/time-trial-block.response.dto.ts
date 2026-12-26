import { ApiProperty } from '@nestjs/swagger';
import type {
  TimeTrialBlockDetailView,
  TimeTrialBlockSummaryView,
} from '../../application/views/time-trial-block.view';
import { TimingMethod } from '../../domain/enums/timing-method.enum';
import { TrackCondition } from '../../domain/enums/track-condition.enum';
import { WindCondition } from '../../domain/enums/wind-condition.enum';
import { TimeTrialRoundResponseDto } from './time-trial-round.response.dto';

export class TimeTrialBlockSummaryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  sessionId!: string;

  @ApiProperty()
  testTypeId!: string;

  @ApiProperty({ enum: TrackCondition })
  trackCondition!: TrackCondition;

  @ApiProperty({ enum: WindCondition, nullable: true })
  windCondition!: WindCondition | null;

  @ApiProperty({ enum: TimingMethod })
  timingMethod!: TimingMethod;

  @ApiProperty({ type: Boolean })
  hasRivals!: boolean;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty()
  createdBy!: string;

  @ApiProperty()
  createdAt!: string;

  static fromSummary(
    view: TimeTrialBlockSummaryView,
  ): TimeTrialBlockSummaryResponseDto {
    const dto = new TimeTrialBlockSummaryResponseDto();
    TimeTrialBlockSummaryResponseDto.populateSummary(dto, view);
    return dto;
  }

  protected static populateSummary(
    target: TimeTrialBlockSummaryResponseDto,
    view: TimeTrialBlockSummaryView,
  ): void {
    target.id = view.id;
    target.sessionId = view.sessionId;
    target.testTypeId = view.testTypeId;
    target.trackCondition = view.trackCondition;
    target.windCondition = view.windCondition;
    target.timingMethod = view.timingMethod;
    target.hasRivals = view.hasRivals;
    target.notes = view.notes;
    target.createdBy = view.createdBy;
    target.createdAt = view.createdAt.toISOString();
  }
}

export class TimeTrialBlockResponseDto extends TimeTrialBlockSummaryResponseDto {
  @ApiProperty({ type: [TimeTrialRoundResponseDto] })
  rounds!: TimeTrialRoundResponseDto[];

  static fromDetail(view: TimeTrialBlockDetailView): TimeTrialBlockResponseDto {
    const dto = new TimeTrialBlockResponseDto();
    TimeTrialBlockSummaryResponseDto.populateSummary(dto, view);
    dto.rounds = view.rounds.map((round) => TimeTrialRoundResponseDto.from(round));
    return dto;
  }
}
