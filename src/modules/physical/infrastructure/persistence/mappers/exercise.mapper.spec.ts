import { ExerciseCategory } from '../../../domain/enums/exercise-category.enum';
import { anExercise } from '../../../testing/physical.fixtures';
import { ExerciseMapper } from './exercise.mapper';

describe('ExerciseMapper', () => {
  it('should round-trip global system exercise and custom organization exercise between Domain and ORM', () => {
    const globalExercise = anExercise();
    const globalOrm = ExerciseMapper.toOrm(globalExercise);
    expect(globalOrm).toMatchObject({
      id: globalExercise.id,
      organizationId: null,
      name: 'Sentadilla Trasera',
      category: ExerciseCategory.STRENGTH,
      isSystemDefault: true,
    });
    expect(ExerciseMapper.toDomain(globalOrm).toSnapshot()).toEqual(
      globalExercise.toSnapshot(),
    );

    const orgExercise = anExercise({
      id: '41000000-0000-4000-8000-000000000099',
      organizationId: '550e8400-e29b-41d4-a716-446655440020',
      name: 'Salto Cajón BMX',
      category: ExerciseCategory.PLYOMETRICS,
      isSystemDefault: false,
    });
    const orgOrm = ExerciseMapper.toOrm(orgExercise);
    expect(ExerciseMapper.toDomain(orgOrm).toSnapshot()).toEqual(
      orgExercise.toSnapshot(),
    );
  });
});
