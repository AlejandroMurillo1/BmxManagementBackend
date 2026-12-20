import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Visibility } from '../../../../shared/domain/visibility.enum';

export class SplitEntryDto {
  @ApiProperty({ type: String, maxLength: 40, example: 'Holeshot' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  label!: string;

  @ApiProperty({ type: Number, minimum: 1, example: 3120 })
  @IsInt()
  @Min(1)
  timeMs!: number;
}

export class RecordTimeTrialRoundDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  athleteId!: string;

  @ApiProperty({ type: Number, minimum: 1, example: 1 })
  @IsInt()
  @Min(1)
  roundNumber!: number;

  @ApiProperty({
    type: Number,
    minimum: 1,
    example: 32450,
    description: 'Elapsed time strictly in positive integer milliseconds',
  })
  @IsInt()
  @Min(1)
  timeMs!: number;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  reactionTimeMs?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  restSeconds?: number | null;

  @ApiPropertyOptional({
    type: [SplitEntryDto],
    nullable: true,
    minItems: 1,
    maxItems: 10,
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => SplitEntryDto)
  splits?: SplitEntryDto[] | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Optional bikeSetupId; omit or pass null to automatically resolve the athlete primary bike',
  })
  @IsOptional()
  @IsUUID()
  bikeSetupId?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 10, maximum: 150 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(10)
  @Max(150)
  psiFront?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 10, maximum: 150 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(10)
  @Max(150)
  psiRear?: number | null;

  @ApiPropertyOptional({ enum: Visibility })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @IsDateString({ strict: true })
  recordedAt?: string;
}
