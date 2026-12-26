import { ApiProperty } from '@nestjs/swagger';
import type { ComputedGearing } from '../../domain/value-objects/bike-snapshot';

export class ComputedGearingResponseDto {
  @ApiProperty({ type: Number, example: 4.28 })
  rolloutM!: number;

  @ApiProperty({ type: Number, example: 53.57 })
  gearInches!: number;

  @ApiProperty({ type: Number, example: 3.89 })
  gainRatio!: number;

  static from(gearing: ComputedGearing): ComputedGearingResponseDto {
    const dto = new ComputedGearingResponseDto();
    dto.rolloutM = gearing.rolloutM;
    dto.gearInches = gearing.gearInches;
    dto.gainRatio = gearing.gainRatio;
    return dto;
  }
}
