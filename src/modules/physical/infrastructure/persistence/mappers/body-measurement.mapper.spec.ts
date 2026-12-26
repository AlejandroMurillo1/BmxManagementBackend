import { aBodyMeasurement } from '../../../testing/physical.fixtures';
import { BodyMeasurementMapper } from './body-measurement.mapper';

describe('BodyMeasurementMapper', () => {
  it('should round-trip BodyMeasurement preserving numeric fields and cloning/freezing extraMetrics JSONB without shared references', () => {
    const full = aBodyMeasurement({
      weightKg: 71.25,
      heightCm: 177.5,
      bodyFatPct: 9.8,
      extraMetrics: { wingspanCm: 180, thighGirthCm: 59.2, hydrated: true },
    });
    const orm = BodyMeasurementMapper.toOrm(full);
    expect(orm).toMatchObject({
      id: full.id,
      athleteId: full.athleteId,
      weightKg: 71.25,
      heightCm: 177.5,
      bodyFatPct: 9.8,
      extraMetrics: { wingspanCm: 180, thighGirthCm: 59.2, hydrated: true },
      recordedAt: '2026-04-10',
      recordedBy: full.recordedBy,
    });

    const restored = BodyMeasurementMapper.toDomain(orm);
    expect(restored.toSnapshot()).toEqual(full.toSnapshot());
    expect(Object.isFrozen(restored.extraMetrics)).toBe(true);
    expect(orm.extraMetrics).not.toBe(full.extraMetrics);

    const minimal = aBodyMeasurement({
      heightCm: null,
      bodyFatPct: null,
      extraMetrics: null,
    });
    const minimalOrm = BodyMeasurementMapper.toOrm(minimal);
    expect(BodyMeasurementMapper.toDomain(minimalOrm).toSnapshot()).toEqual(
      minimal.toSnapshot(),
    );
  });
});
