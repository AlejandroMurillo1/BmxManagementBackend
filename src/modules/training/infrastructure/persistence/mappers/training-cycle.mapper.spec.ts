import { aTrainingCycle } from '../../../testing/training.fixtures';
import { TrainingCycleOrmEntity } from '../entities/training-cycle.orm-entity';
import { TrainingCycleMapper } from './training-cycle.mapper';

describe('TrainingCycleMapper', () => {
  it('[TR-MAP-01] should round-trip organization and personal TrainingCycle <-> TrainingCycleOrmEntity', () => {
    const orgCycle = aTrainingCycle();
    const orm = TrainingCycleMapper.toOrm(orgCycle);
    expect(orm).toBeInstanceOf(TrainingCycleOrmEntity);
    expect(TrainingCycleMapper.toDomain(orm).toSnapshot()).toEqual(
      orgCycle.toSnapshot(),
    );

    const personalCycle = aTrainingCycle({
      organizationId: null,
      notes: null,
    });
    const personalOrm = TrainingCycleMapper.toOrm(personalCycle);
    expect(personalOrm.organizationId).toBeNull();
    expect(personalOrm.notes).toBeNull();
    expect(TrainingCycleMapper.toDomain(personalOrm).toSnapshot()).toEqual(
      personalCycle.toSnapshot(),
    );
  });
});
