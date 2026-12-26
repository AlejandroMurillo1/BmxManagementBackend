import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { athleteProfileRequired } from '../../../../shared/domain/errors/common.errors';
import { IamFacade } from '../../../iam';
import {
  TrainingCycle,
  type UpdateTrainingCyclePatch,
} from '../../domain/entities/training-cycle.entity';
import { TrainingErrors } from '../../domain/errors/training.errors';
import {
  TRAINING_CYCLE_REPOSITORY,
  type TrainingCycleRepository,
} from '../../domain/repositories/training-cycle.repository.interface';
import type { TrainingActor } from '../training.facade.types';
import type { TrainingCycleView } from '../views/training-cycle.view';

export interface CreateTrainingCycleServiceInput {
  readonly organizationId?: string | null;
  readonly name: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly notes?: string | null;
}

@Injectable()
export class TrainingCycleService {
  constructor(
    @Inject(TRAINING_CYCLE_REPOSITORY)
    private readonly cycleRepo: TrainingCycleRepository,
    private readonly iamFacade: IamFacade,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async createCycle(
    actor: TrainingActor,
    input: CreateTrainingCycleServiceInput,
  ): Promise<TrainingCycleView> {
    const organizationId = input.organizationId ?? null;

    if (organizationId !== null) {
      const isStaff = await this.iamFacade.isStaffOf(actor.userId, organizationId);
      if (!isStaff) {
        throw TrainingErrors.sessionManagementDenied();
      }
    } else if (actor.athleteProfileId === null) {
      throw athleteProfileRequired();
    }

    const cycle = TrainingCycle.create(
      {
        organizationId,
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
        notes: input.notes,
        createdBy: actor.userId,
      },
      this.clock,
    );

    await this.cycleRepo.save(cycle);
    return cycle.toSnapshot();
  }

  async listCycles(
    actor: TrainingActor,
    organizationId?: string,
  ): Promise<TrainingCycleView[]> {
    if (organizationId !== undefined) {
      const roles = await this.iamFacade.getActiveRoles(actor.userId, organizationId);
      if (roles.length === 0) {
        throw TrainingErrors.insufficientOrgRole();
      }
      const cycles = await this.cycleRepo.listByOrganization(organizationId);
      return cycles.map((cycle) => cycle.toSnapshot());
    }

    const personal = await this.cycleRepo.listPersonal(actor.userId);
    return personal.map((cycle) => cycle.toSnapshot());
  }

  async updateCycle(
    actor: TrainingActor,
    cycleId: string,
    patch: UpdateTrainingCyclePatch,
  ): Promise<TrainingCycleView> {
    const cycle = await this.cycleRepo.findById(cycleId);
    if (!cycle) {
      throw TrainingErrors.trainingCycleNotFound();
    }

    if (cycle.organizationId === null) {
      if (cycle.createdBy !== actor.userId) {
        throw TrainingErrors.trainingCycleNotFound();
      }
    } else {
      const isStaff = await this.iamFacade.isStaffOf(
        actor.userId,
        cycle.organizationId,
      );
      if (!isStaff) {
        throw TrainingErrors.sessionManagementDenied();
      }
    }

    cycle.update(patch);
    await this.cycleRepo.save(cycle);
    return cycle.toSnapshot();
  }
}
