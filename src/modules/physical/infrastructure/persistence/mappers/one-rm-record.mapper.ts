import { OneRmRecord } from '../../../domain/entities/one-rm-record.entity';
import { OneRmRecordOrmEntity } from '../entities/one-rm-record.orm-entity';

export class OneRmRecordMapper {
  static toDomain(orm: OneRmRecordOrmEntity): OneRmRecord {
    return OneRmRecord.restore({
      id: orm.id,
      athleteId: orm.athleteId,
      exerciseId: orm.exerciseId,
      weightKg: orm.weightKg,
      measurementMethod: orm.measurementMethod,
      isVerified: orm.isVerified,
      recordedAt: orm.recordedAt,
      recordedBy: orm.recordedBy,
      notes: orm.notes ?? null,
      createdAt: orm.createdAt,
    });
  }

  static toOrm(domain: OneRmRecord): OneRmRecordOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new OneRmRecordOrmEntity();
    orm.id = snap.id;
    orm.athleteId = snap.athleteId;
    orm.exerciseId = snap.exerciseId;
    orm.weightKg = snap.weightKg;
    orm.measurementMethod = snap.measurementMethod;
    orm.isVerified = snap.isVerified;
    orm.recordedAt = snap.recordedAt;
    orm.recordedBy = snap.recordedBy;
    orm.notes = snap.notes;
    orm.createdAt = snap.createdAt;
    return orm;
  }
}
