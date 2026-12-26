import { ApiProperty } from '@nestjs/swagger';
import type { RecoveryAnalysisView } from '../../application/views/recovery-analysis.view';
import type {
  RecoveryTransition,
  RestDurationBucket,
} from '../../domain/services/recovery-analyzer.service';

export class RecoveryTransitionResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  fromRoundId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  toRoundId!: string;

  @ApiProperty({ type: Number })
  fromRoundNumber!: number;

  @ApiProperty({ type: Number })
  toRoundNumber!: number;

  @ApiProperty({ type: Number, nullable: true })
  restSeconds!: number | null;

  @ApiProperty({ type: Number })
  deltaMs!: number;

  @ApiProperty({ type: Number })
  deltaPct!: number;

  static from(transition: RecoveryTransition): RecoveryTransitionResponseDto {
    const dto = new RecoveryTransitionResponseDto();
    dto.fromRoundId = transition.fromRoundId;
    dto.toRoundId = transition.toRoundId;
    dto.fromRoundNumber = transition.fromRoundNumber;
    dto.toRoundNumber = transition.toRoundNumber;
    dto.restSeconds = transition.restSeconds;
    dto.deltaMs = transition.deltaMs;
    dto.deltaPct = transition.deltaPct;
    return dto;
  }
}

export class RecoveryAnalysisResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  athleteId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  blockId!: string;

  @ApiProperty({ type: Number })
  roundsCount!: number;

  @ApiProperty({ type: [RecoveryTransitionResponseDto] })
  transitions!: RecoveryTransitionResponseDto[];

  @ApiProperty({ type: String, nullable: true })
  bestRestBucket!: RestDurationBucket | null;

  @ApiProperty({ type: Number, nullable: true })
  avgDeltaMs!: number | null;

  static from(view: RecoveryAnalysisView): RecoveryAnalysisResponseDto {
    const dto = new RecoveryAnalysisResponseDto();
    dto.athleteId = view.athleteId;
    dto.blockId = view.blockId;
    dto.roundsCount = view.roundsCount;
    dto.transitions = view.transitions.map((t) =>
      RecoveryTransitionResponseDto.from(t),
    );
    dto.bestRestBucket = view.bestRestBucket;
    dto.avgDeltaMs = view.avgDeltaMs;
    return dto;
  }
}
