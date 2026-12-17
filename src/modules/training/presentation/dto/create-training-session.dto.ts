import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { SessionType } from '../../domain/enums/session-type.enum';

export class CreateTrainingSessionDto {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  organizationId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  cycleId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  trackId?: string | null;

  @ApiProperty({ type: String, maxLength: 150, example: 'Partidor y Primera Recta' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @ApiProperty({ enum: SessionType, example: SessionType.GATE_START })
  @IsEnum(SessionType)
  sessionType!: SessionType;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-03-15T15:00:00.000Z' })
  @IsDateString({ strict: true })
  scheduledAt!: string;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1, maximum: 600 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  durationMinutes?: number | null;

  @ApiPropertyOptional({ enum: Visibility })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  planNotes?: string | null;
}
