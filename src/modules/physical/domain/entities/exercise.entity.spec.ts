import { ExerciseCategory } from '../enums/exercise-category.enum';
import { Exercise } from './exercise.entity';

describe('Exercise entity', () => {
  const orgId = '550e8400-e29b-41d4-a716-446655440021';

  it('[PH-EX-01] should create custom organization exercise with isSystemDefault=false, support global exercises via restore, and reject invalid name/orgId', () => {
    const custom = Exercise.createForOrganization({
      organizationId: orgId,
      name: '  Salto al Cajón Lastra  ',
      category: ExerciseCategory.PLYOMETRICS,
    });

    expect(custom.id).toBeDefined();
    expect(custom.organizationId).toBe(orgId);
    expect(custom.name).toBe('Salto al Cajón Lastra');
    expect(custom.category).toBe(ExerciseCategory.PLYOMETRICS);
    expect(custom.isSystemDefault).toBe(false);
    expect(custom.isGlobal()).toBe(false);
    expect(Exercise.restore(custom.toSnapshot()).toSnapshot()).toEqual(
      custom.toSnapshot(),
    );

    const globalSeeded = Exercise.restore({
      id: '40000000-0000-4000-8000-000000000001',
      organizationId: null,
      name: 'Sentadilla Trasera',
      category: ExerciseCategory.STRENGTH,
      isSystemDefault: true,
    });
    expect(globalSeeded.isGlobal()).toBe(true);

    expect(() =>
      Exercise.createForOrganization({
        organizationId: '   ',
        name: 'Sentadilla',
        category: ExerciseCategory.STRENGTH,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_EXERCISE' }));

    expect(() =>
      Exercise.createForOrganization({
        organizationId: orgId,
        name: 'S',
        category: ExerciseCategory.STRENGTH,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_EXERCISE' }));

    expect(() =>
      Exercise.createForOrganization({
        organizationId: orgId,
        name: 'x'.repeat(81),
        category: ExerciseCategory.STRENGTH,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_EXERCISE' }));
  });
});
