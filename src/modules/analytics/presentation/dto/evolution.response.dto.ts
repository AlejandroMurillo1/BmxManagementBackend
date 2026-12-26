import { ApiProperty } from '@nestjs/swagger';
import { TimingMethod } from '../../../timetrials';
import type { EvolutionPointView } from '../../application/views/evolution-point.view';

export class EvolutionPointResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  roundId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  blockId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  trackId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  trackName!: string | null;

  @ApiProperty({ type: String, format: 'uuid' })
  testTypeId!: string;

  @ApiProperty({ type: String })
  testTypeName!: string;

  @ApiProperty({ type: Number })
  roundNumber!: number;

  @ApiProperty({ type: Number })
  timeMs!: number;

  @ApiProperty({ type: Number, nullable: true })
  reactionTimeMs!: number | null;

  @ApiProperty({ enum: TimingMethod })
  timingMethod!: TimingMethod;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  bikeSetupId!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  recordedAt!: string;

  static from(view: EvolutionPointView): EvolutionPointResponseDto {
    const dto = new EvolutionPointResponseDto();
    dto.roundId = view.roundId;
    dto.blockId = view.blockId;
    dto.sessionId = view.sessionId;
    dto.trackId = view.trackId;
    dto.trackName = view.trackName;
    dto.testTypeId = view.testTypeId;
    dto.testTypeName = view.testTypeName;
    dto.roundNumber = view.roundNumber;
    dto.timeMs = view.timeMs;
    dto.reactionTimeMs = view.reactionTimeMs;
    dto.timingMethod = view.timingMethod;
    dto.bikeSetupId = view.bikeSetupId;
    dto.recordedAt = view.recordedAt.toISOString();
    return dto;
  }
}
