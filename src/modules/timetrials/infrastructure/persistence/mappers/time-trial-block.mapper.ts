import { TimeTrialBlock } from '../../../domain/entities/time-trial-block.entity';
import { TimeTrialBlockOrmEntity } from '../entities/time-trial-block.orm-entity';

export const TimeTrialBlockMapper = {
  toDomain(orm: TimeTrialBlockOrmEntity): TimeTrialBlock {
    return TimeTrialBlock.restore({
      id: orm.id,
      sessionId: orm.sessionId,
      testTypeId: orm.testTypeId,
      trackCondition: orm.trackCondition,
      windCondition: orm.windCondition,
      timingMethod: orm.timingMethod,
      hasRivals: orm.hasRivals,
      notes: orm.notes,
      createdBy: orm.createdBy,
      createdAt: orm.createdAt,
    });
  },

  toOrm(domain: TimeTrialBlock): TimeTrialBlockOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new TimeTrialBlockOrmEntity();
    orm.id = snap.id;
    orm.sessionId = snap.sessionId;
    orm.testTypeId = snap.testTypeId;
    orm.trackCondition = snap.trackCondition;
    orm.windCondition = snap.windCondition;
    orm.timingMethod = snap.timingMethod;
    orm.hasRivals = snap.hasRivals;
    orm.notes = snap.notes;
    orm.createdBy = snap.createdBy;
    orm.createdAt = snap.createdAt;
    return orm;
  },
} as const;
