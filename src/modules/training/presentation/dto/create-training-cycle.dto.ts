import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class CreateTrainingCycleDto {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  organizationId?: string | null;

  @ApiProperty({ type: String, maxLength: 120, example: 'Macrociclo Copa Nacional' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ type: String, example: '2026-03-01' })
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'startDate must be formatted as YYYY-MM-DD' })
  @IsDateString({ strict: true })
  startDate!: string;

  @ApiProperty({ type: String, example: '2026-06-30' })
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'endDate must be formatted as YYYY-MM-DD' })
  @IsDateString({ strict: true })
  endDate!: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
