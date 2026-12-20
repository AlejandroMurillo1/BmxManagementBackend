import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { TestTypeCategory } from '../../domain/enums/test-type-category.enum';

export class CreateTestTypeDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 80, example: 'Sprint 30m' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: TestTypeCategory, example: TestTypeCategory.SPRINT })
  @IsEnum(TestTypeCategory)
  category!: TestTypeCategory;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1, maximum: 2000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2000)
  distanceMeters?: number | null;
}
