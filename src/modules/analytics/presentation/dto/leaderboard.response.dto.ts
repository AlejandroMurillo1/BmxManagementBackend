import { ApiProperty } from '@nestjs/swagger';
import type { Paginated } from '../../../../shared/application/paginated';
import type { BikeSnapshotV1 } from '../../../equipment';
import { Gender } from '../../../iam';
import { TimingMethod } from '../../../timetrials';
import type { LeaderboardEntryView } from '../../application/views/leaderboard-entry.view';

export class LeaderboardEntryResponseDto {
  @ApiProperty({ type: Number })
  rank!: number;

  @ApiProperty({ type: String, format: 'uuid' })
  athleteId!: string;

  @ApiProperty({ type: String })
  fullName!: string;

  @ApiProperty({ enum: Gender, nullable: true })
  gender!: Gender | null;

  @ApiProperty({ type: String, nullable: true })
  category!: string | null;

  @ApiProperty({ type: String, format: 'uuid' })
  roundId!: string;

  @ApiProperty({ type: Number })
  bestTimeMs!: number;

  @ApiProperty({ type: Number, nullable: true })
  reactionTimeMs!: number | null;

  @ApiProperty({ enum: TimingMethod })
  timingMethod!: TimingMethod;

  @ApiProperty({ type: String, format: 'date-time' })
  recordedAt!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  bikeSnapshot!: BikeSnapshotV1;

  static from(view: LeaderboardEntryView): LeaderboardEntryResponseDto {
    const dto = new LeaderboardEntryResponseDto();
    dto.rank = view.rank;
    dto.athleteId = view.athleteId;
    dto.fullName = view.fullName;
    dto.gender = view.gender;
    dto.category = view.category;
    dto.roundId = view.roundId;
    dto.bestTimeMs = view.bestTimeMs;
    dto.reactionTimeMs = view.reactionTimeMs;
    dto.timingMethod = view.timingMethod;
    dto.recordedAt = view.recordedAt.toISOString();
    dto.bikeSnapshot = view.bikeSnapshot;
    return dto;
  }
}

export class PaginatedLeaderboardResponseDto {
  @ApiProperty({ type: [LeaderboardEntryResponseDto] })
  items!: LeaderboardEntryResponseDto[];

  @ApiProperty({ type: Number })
  total!: number;

  @ApiProperty({ type: Number })
  limit!: number;

  @ApiProperty({ type: Number })
  offset!: number;

  static from(page: Paginated<LeaderboardEntryView>): PaginatedLeaderboardResponseDto {
    const dto = new PaginatedLeaderboardResponseDto();
    dto.items = page.items.map((item) => LeaderboardEntryResponseDto.from(item));
    dto.total = page.total;
    dto.limit = page.limit;
    dto.offset = page.offset;
    return dto;
  }
}
