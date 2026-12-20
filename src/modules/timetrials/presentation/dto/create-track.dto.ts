import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { SurfaceType } from '../../domain/enums/surface-type.enum';

export class CreateTrackDto {
  @ApiProperty({ type: String, minLength: 2, maxLength: 120, example: 'Pista Envigado' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 100, example: 'Envigado' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city!: string;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 50, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(1000)
  lengthMeters?: number | null;

  @ApiPropertyOptional({ enum: SurfaceType, nullable: true })
  @IsOptional()
  @IsEnum(SurfaceType)
  surfaceType?: SurfaceType | null;
}
