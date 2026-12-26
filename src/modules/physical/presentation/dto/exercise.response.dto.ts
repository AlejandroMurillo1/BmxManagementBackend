import { ApiProperty } from '@nestjs/swagger';
import type { ExerciseView } from '../../application/views/exercise.view';
import { ExerciseCategory } from '../../domain/enums/exercise-category.enum';

export class ExerciseResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organizationId!: string | null;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ enum: ExerciseCategory })
  category!: ExerciseCategory;

  @ApiProperty({ type: Boolean })
  isSystemDefault!: boolean;

  static from(view: ExerciseView): ExerciseResponseDto {
    const dto = new ExerciseResponseDto();
    dto.id = view.id;
    dto.organizationId = view.organizationId;
    dto.name = view.name;
    dto.category = view.category;
    dto.isSystemDefault = view.isSystemDefault;
    return dto;
  }
}
