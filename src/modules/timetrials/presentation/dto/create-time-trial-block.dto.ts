import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TimingMethod } from '../../domain/enums/timing-method.enum';
import { TrackCondition } from '../../domain/enums/track-condition.enum';
import { WindCondition } from '../../domain/enums/wind-condition.enum';

export class CreateTimeTrialBlockDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  testTypeId!: string;

  @ApiProperty({ enum: TrackCondition, example: TrackCondition.DRY })
  @IsEnum(TrackCondition)
  trackCondition!: TrackCondition;

  @ApiPropertyOptional({ enum: WindCondition, nullable: true })
  @IsOptional()
  @IsEnum(WindCondition)
  windCondition?: WindCondition | null;

  @ApiProperty({ enum: TimingMethod, example: TimingMethod.PHOTOCELL })
  @IsEnum(TimingMethod)
  timingMethod!: TimingMethod;

  @ApiPropertyOptional({ type: Boolean, default: false })
  @IsOptional()
  @IsBoolean()
  hasRivals?: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
