import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
} from 'class-validator';
import { MeasurementMethod } from '../../domain/enums/measurement-method.enum';

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreateOneRmDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  exerciseId!: string;

  @ApiProperty({ type: Number, minimum: 0.01, maximum: 500, example: 140 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(500)
  weightKg!: number;

  @ApiProperty({ enum: MeasurementMethod, example: MeasurementMethod.ENCODER })
  @IsEnum(MeasurementMethod)
  measurementMethod!: MeasurementMethod;

  @ApiProperty({ type: String, format: 'date', example: '2026-04-15' })
  @IsString()
  @Matches(CALENDAR_DATE_PATTERN, {
    message: 'recordedAt must follow YYYY-MM-DD format',
  })
  recordedAt!: string;

  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
