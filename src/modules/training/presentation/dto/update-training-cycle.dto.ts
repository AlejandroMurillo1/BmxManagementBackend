import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class UpdateTrainingCycleDto {
  @ApiPropertyOptional({ type: String, maxLength: 120 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ type: String, example: '2026-03-01' })
  @IsOptional()
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'startDate must be formatted as YYYY-MM-DD' })
  @IsDateString({ strict: true })
  startDate?: string;

  @ApiPropertyOptional({ type: String, example: '2026-06-30' })
  @IsOptional()
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'endDate must be formatted as YYYY-MM-DD' })
  @IsDateString({ strict: true })
  endDate?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
