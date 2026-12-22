import { Inject, Injectable } from '@nestjs/common';
import { IamFacade } from '../../../iam';
import {
  type CreateOrganizationExerciseInput,
  Exercise,
} from '../../domain/entities/exercise.entity';
import { PhysicalErrors } from '../../domain/errors/physical.errors';
import {
  EXERCISE_REPOSITORY,
  type ExerciseRepository,
} from '../../domain/repositories/exercise.repository.interface';
import type { ExerciseView } from '../views/exercise.view';

@Injectable()
export class ExerciseService {
  constructor(
    @Inject(EXERCISE_REPOSITORY)
    private readonly exerciseRepo: ExerciseRepository,
    private readonly iamFacade: IamFacade,
  ) {}

  async createOrganizationExercise(
    actorUserId: string,
    input: CreateOrganizationExerciseInput,
  ): Promise<ExerciseView> {
    const isStaff = await this.iamFacade.isStaffOf(actorUserId, input.organizationId);
    if (!isStaff) {
      throw PhysicalErrors.insufficientOrgRole();
    }

    const exercise = Exercise.createForOrganization(input);
    const alreadyExists = await this.exerciseRepo.existsByNameInScope(
      exercise.organizationId,
      exercise.name,
    );
    if (alreadyExists) {
      throw PhysicalErrors.exerciseAlreadyExists();
    }

    await this.exerciseRepo.save(exercise);
    return exercise.toSnapshot();
  }

  async listAvailableExercises(
    actorUserId: string,
    organizationId?: string,
  ): Promise<ExerciseView[]> {
    if (organizationId !== undefined) {
      const roles = await this.iamFacade.getActiveRoles(actorUserId, organizationId);
      if (roles.length === 0) {
        throw PhysicalErrors.insufficientOrgRole();
      }
    }

    const exercises = await this.exerciseRepo.listAvailableForOrganization(
      organizationId ?? null,
    );
    return exercises.map((ex) => ex.toSnapshot());
  }
}
