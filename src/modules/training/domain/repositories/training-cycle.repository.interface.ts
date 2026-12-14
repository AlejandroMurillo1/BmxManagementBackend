import type { TrainingCycle } from '../entities/training-cycle.entity';

export const TRAINING_CYCLE_REPOSITORY = Symbol('TRAINING_CYCLE_REPOSITORY');

export interface TrainingCycleRepository {
  findById(id: string): Promise<TrainingCycle | null>;
  listByOrganization(organizationId: string): Promise<TrainingCycle[]>;
  listPersonal(userId: string): Promise<TrainingCycle[]>;
  save(cycle: TrainingCycle): Promise<void>;
}
