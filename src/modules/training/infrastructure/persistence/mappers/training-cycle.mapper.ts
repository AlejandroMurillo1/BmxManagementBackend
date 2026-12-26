import { TrainingCycle } from '../../../domain/entities/training-cycle.entity';
import { TrainingCycleOrmEntity } from '../entities/training-cycle.orm-entity';

export class TrainingCycleMapper {
  static toDomain(orm: TrainingCycleOrmEntity): TrainingCycle {
    return TrainingCycle.restore({
      id: orm.id,
      organizationId: orm.organizationId ?? null,
      name: orm.name,
      startDate: orm.startDate,
      endDate: orm.endDate,
      notes: orm.notes ?? null,
      createdBy: orm.createdBy,
      createdAt: orm.createdAt,
    });
  }

  static toOrm(domain: TrainingCycle): TrainingCycleOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new TrainingCycleOrmEntity();
    orm.id = snap.id;
    orm.organizationId = snap.organizationId;
    orm.name = snap.name;
    orm.startDate = snap.startDate;
    orm.endDate = snap.endDate;
    orm.notes = snap.notes;
    orm.createdBy = snap.createdBy;
    orm.createdAt = snap.createdAt;
    return orm;
  }
}
