import { ApiProperty } from '@nestjs/swagger';
import type { BikeSnapshotV1 } from '../../../equipment';
import { TimingMethod } from '../../../timetrials';
import type { PersonalRecordView } from '../../application/views/personal-record.view';

export class PersonalRecordResponseDto {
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

  @ApiProperty({ type: Number, nullable: true })
  reactionTimeMs!: number | null;

  @ApiProperty({ enum: TimingMethod })
  timingMethod!: TimingMethod;

  @ApiProperty({ type: String, format: 'date-time' })
  recordedAt!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  bikeSnapshot!: BikeSnapshotV1;

  static from(view: PersonalRecordView): PersonalRecordResponseDto {
    const dto = new PersonalRecordResponseDto();
    dto.trackId = view.trackId;
    dto.trackName = view.trackName;
    dto.testTypeId = view.testTypeId;
    dto.testTypeName = view.testTypeName;
    dto.roundId = view.roundId;
    dto.timeMs = view.timeMs;
    dto.reactionTimeMs = view.reactionTimeMs;
    dto.timingMethod = view.timingMethod;
    dto.recordedAt = view.recordedAt.toISOString();
    dto.bikeSnapshot = view.bikeSnapshot;
    return dto;
  }
}
