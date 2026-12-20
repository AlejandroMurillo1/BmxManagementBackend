import type { Exercise } from '../entities/exercise.entity';

export const EXERCISE_REPOSITORY = Symbol('EXERCISE_REPOSITORY');

export interface ExerciseRepository {
  findById(id: string): Promise<Exercise | null>;
  findByIds(ids: readonly string[]): Promise<Exercise[]>;
  existsByNameInScope(organizationId: string | null, name: string): Promise<boolean>;
  listAvailableForOrganization(organizationId: string | null): Promise<Exercise[]>;
  save(exercise: Exercise): Promise<void>;
}
