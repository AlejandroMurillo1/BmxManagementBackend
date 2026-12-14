import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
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
} from 'class-validator';
import { WheelClass } from '../../domain/enums/wheel-class.enum';

export class UpdateBikeSetupDto {
  @ApiPropertyOptional({ type: String, maxLength: 80 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: WheelClass })
  @IsOptional()
  @IsEnum(WheelClass)
  wheelClass?: WheelClass;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  frame?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  frameSize?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  handlebar?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 0, maximum: 15 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(15)
  handlebarRiseIn?: number | null;

  @ApiPropertyOptional({ type: Number, minimum: 100, maximum: 200 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(100)
  @Max(200)
  crankLengthMm?: number;

  @ApiPropertyOptional({ type: Number, minimum: 20, maximum: 60 })
  @IsOptional()
  @IsInt()
  @Min(20)
  @Max(60)
  chainringTeeth?: number;

  @ApiPropertyOptional({ type: Number, minimum: 10, maximum: 25 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(25)
  rearCogTeeth?: number;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  rearTireId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  frontTireId?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 10, maximum: 150 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(10)
  @Max(150)
  defaultPsiFront?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 10, maximum: 150 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(10)
  @Max(150)
  defaultPsiRear?: number | null;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Set true to atomically mark this bike as the primary setup',
  })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
