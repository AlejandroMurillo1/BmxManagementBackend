import type { AuthenticatedUser } from '../../../iam';
import type { ExerciseService } from '../../application/services/exercise.service';
import type { ExerciseView } from '../../application/views/exercise.view';
import { ExerciseCategory } from '../../domain/enums/exercise-category.enum';
import { ExerciseController } from './exercise.controller';

describe('ExerciseController', () => {
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'coach@club.co',
    athleteProfileId: null,
  };

  const sampleView: ExerciseView = {
    id: '41000000-0000-4000-8000-000000000001',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    name: 'Salto al Cajón 95cm',
    category: ExerciseCategory.PLYOMETRICS,
    isSystemDefault: false,
  };

  it('should delegate listAvailableExercises and createOrganizationExercise mapping ExerciseView to ExerciseResponseDto', async () => {
    const exerciseService: jest.Mocked<
      Pick<ExerciseService, 'listAvailableExercises' | 'createOrganizationExercise'>
    > = {
      listAvailableExercises: jest.fn().mockResolvedValue([sampleView]),
      createOrganizationExercise: jest.fn().mockResolvedValue(sampleView),
    };
    const controller = new ExerciseController(
      exerciseService as unknown as ExerciseService,
    );

    const listed = await controller.listAvailableExercises(actor, {
      organizationId: sampleView.organizationId ?? undefined,
    });
    expect(exerciseService.listAvailableExercises).toHaveBeenCalledWith(
      actor.userId,
      sampleView.organizationId,
    );
    expect(listed).toEqual([sampleView]);

    const created = await controller.createOrganizationExercise(actor, {
      organizationId: sampleView.organizationId!,
      name: sampleView.name,
      category: sampleView.category,
    });
    expect(exerciseService.createOrganizationExercise).toHaveBeenCalledWith(
      actor.userId,
      {
        organizationId: sampleView.organizationId,
        name: sampleView.name,
        category: sampleView.category,
      },
    );
    expect(created).toEqual(sampleView);
  });
});
