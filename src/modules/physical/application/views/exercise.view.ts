import type { ExerciseCategory } from '../../domain/enums/exercise-category.enum';

export interface ExerciseView {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly category: ExerciseCategory;
  readonly isSystemDefault: boolean;
}
