import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsString, IsUUID, Length } from 'class-validator';
import { ExerciseCategory } from '../../domain/enums/exercise-category.enum';

export class CreateExerciseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 80, example: 'Salto al Cajón 95cm' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 80)
  name!: string;

  @ApiProperty({ enum: ExerciseCategory, example: ExerciseCategory.PLYOMETRICS })
  @IsEnum(ExerciseCategory)
  category!: ExerciseCategory;
}
