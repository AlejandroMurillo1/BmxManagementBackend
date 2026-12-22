import { BodyMeasurement } from '../../../domain/entities/body-measurement.entity';
import { BodyMeasurementOrmEntity } from '../entities/body-measurement.orm-entity';

export class BodyMeasurementMapper {
  static toDomain(orm: BodyMeasurementOrmEntity): BodyMeasurement {
    return BodyMeasurement.restore({
      id: orm.id,
      athleteId: orm.athleteId,
      weightKg: orm.weightKg,
      heightCm: orm.heightCm ?? null,
      bodyFatPct: orm.bodyFatPct ?? null,
      extraMetrics: orm.extraMetrics ? { ...orm.extraMetrics } : null,
      recordedAt: orm.recordedAt,
      recordedBy: orm.recordedBy,
      createdAt: orm.createdAt,
    });
  }

  static toOrm(domain: BodyMeasurement): BodyMeasurementOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new BodyMeasurementOrmEntity();
    orm.id = snap.id;
    orm.athleteId = snap.athleteId;
    orm.weightKg = snap.weightKg;
    orm.heightCm = snap.heightCm;
    orm.bodyFatPct = snap.bodyFatPct;
    orm.extraMetrics = snap.extraMetrics ? { ...snap.extraMetrics } : null;
    orm.recordedAt = snap.recordedAt;
    orm.recordedBy = snap.recordedBy;
    orm.createdAt = snap.createdAt;
    return orm;
  }
}
