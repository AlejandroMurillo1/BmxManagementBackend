import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import type { ExtraMetricPrimitive } from '../../domain/entities/body-measurement.entity';

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreateBodyMeasurementDto {
  @ApiProperty({ type: Number, minimum: 0.01, maximum: 250, example: 70.4 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(250)
  weightKg!: number;

  @ApiPropertyOptional({ type: Number, minimum: 80, maximum: 250, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(80)
  @Max(250)
  heightCm?: number | null;

  @ApiPropertyOptional({ type: Number, minimum: 2, maximum: 60, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(2)
  @Max(60)
  bodyFatPct?: number | null;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: { wingspanCm: 178 },
  })
  @IsOptional()
  @IsObject()
  extraMetrics?: Record<string, ExtraMetricPrimitive> | null;

  @ApiProperty({ type: String, format: 'date', example: '2026-04-15' })
  @IsString()
  @Matches(CALENDAR_DATE_PATTERN, {
    message: 'recordedAt must follow YYYY-MM-DD format',
  })
  recordedAt!: string;
}
