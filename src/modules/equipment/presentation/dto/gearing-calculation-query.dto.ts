import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsUUID, Max, Min } from 'class-validator';

export class GearingCalculationQueryDto {
  @ApiProperty({ type: Number, minimum: 20, maximum: 60, example: 44 })
  @Type(() => Number)
  @IsInt()
  @Min(20)
  @Max(60)
  chainringTeeth!: number;

  @ApiProperty({ type: Number, minimum: 10, maximum: 25, example: 16 })
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(25)
  rearCogTeeth!: number;

  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  rearTireId!: string;

  @ApiProperty({ type: Number, minimum: 100, maximum: 200, example: 175 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(100)
  @Max(200)
  crankLengthMm!: number;
}
