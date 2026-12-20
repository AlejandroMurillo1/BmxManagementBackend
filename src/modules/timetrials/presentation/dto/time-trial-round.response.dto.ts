import { ApiProperty } from '@nestjs/swagger';
import type { Paginated } from '../../../../shared/application/paginated';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import type { TimeTrialRoundView } from '../../application/views/time-trial-round.view';
import type { RecordedBikeSnapshot } from '../../domain/value-objects/recorded-bike-snapshot';
import type { SplitEntry } from '../../domain/value-objects/split-entry';

export class SplitEntryResponseDto {
  @ApiProperty()
  label!: string;

  @ApiProperty()
  timeMs!: number;
}

export class TimeTrialRoundResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  blockId!: string;

  @ApiProperty()
  athleteId!: string;

  @ApiProperty()
  roundNumber!: number;

  @ApiProperty()
  timeMs!: number;

  @ApiProperty({ type: Number, nullable: true })
  reactionTimeMs!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  restSeconds!: number | null;

  @ApiProperty({ type: [SplitEntryResponseDto], nullable: true })
  splits!: SplitEntry[] | null;

  @ApiProperty({ type: String, nullable: true })
  bikeSetupId!: string | null;

  @ApiProperty({ type: Object })
  bikeSnapshot!: RecordedBikeSnapshot;

  @ApiProperty({ type: Boolean })
  isValid!: boolean;

  @ApiProperty({ type: String, nullable: true })
  invalidationReason!: string | null;

  @ApiProperty({ enum: Visibility })
  visibility!: Visibility;

  @ApiProperty()
  recordedAt!: string;

  @ApiProperty()
  recordedBy!: string;

  static from(view: TimeTrialRoundView): TimeTrialRoundResponseDto {
    const dto = new TimeTrialRoundResponseDto();
    dto.id = view.id;
    dto.blockId = view.blockId;
    dto.athleteId = view.athleteId;
    dto.roundNumber = view.roundNumber;
    dto.timeMs = view.timeMs;
    dto.reactionTimeMs = view.reactionTimeMs;
    dto.restSeconds = view.restSeconds;
    dto.splits = view.splits ? view.splits.map((s) => ({ ...s })) : null;
    dto.bikeSetupId = view.bikeSetupId;
    dto.bikeSnapshot = view.bikeSnapshot;
    dto.isValid = view.isValid;
    dto.invalidationReason = view.invalidationReason;
    dto.visibility = view.visibility;
    dto.recordedAt = view.recordedAt.toISOString();
    dto.recordedBy = view.recordedBy;
    return dto;
  }
}

export class PaginatedTimeTrialRoundsResponseDto {
  @ApiProperty({ type: [TimeTrialRoundResponseDto] })
  items!: TimeTrialRoundResponseDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  offset!: number;

  static from(
    page: Paginated<TimeTrialRoundView>,
  ): PaginatedTimeTrialRoundsResponseDto {
    const dto = new PaginatedTimeTrialRoundsResponseDto();
    dto.items = page.items.map((item) => TimeTrialRoundResponseDto.from(item));
    dto.total = page.total;
    dto.limit = page.limit;
    dto.offset = page.offset;
    return dto;
  }
}
