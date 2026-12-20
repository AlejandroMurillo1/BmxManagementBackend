import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { BodyMeasurement } from './body-measurement.entity';

describe('BodyMeasurement entity', () => {
  const clock = new FixedClock('2026-04-15T12:00:00.000Z');
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const recordedBy = '550e8400-e29b-41d4-a716-446655440001';

  it('[PH-BM-01] should record a valid body measurement with optional heightCm, bodyFatPct and frozen extraMetrics plain object', () => {
    const measurement = BodyMeasurement.recordMeasurement(
      {
        athleteId,
        weightKg: 70.45,
        heightCm: 176.5,
        bodyFatPct: 10.2,
        extraMetrics: {
          wingspanCm: 178,
          thighGirthCm: 58.5,
          hydrationOk: true,
          caliperModel: 'Harpenden',
          skinfoldSumMm: null,
        },
        recordedAt: '2026-04-15',
        recordedBy,
      },
      clock,
    );

    expect(measurement.id).toBeDefined();
    expect(measurement.athleteId).toBe(athleteId);
    expect(measurement.weightKg).toBe(70.45);
    expect(measurement.heightCm).toBe(176.5);
    expect(measurement.bodyFatPct).toBe(10.2);
    expect(measurement.extraMetrics).toEqual({
      wingspanCm: 178,
      thighGirthCm: 58.5,
      hydrationOk: true,
      caliperModel: 'Harpenden',
      skinfoldSumMm: null,
    });
    expect(Object.isFrozen(measurement.extraMetrics)).toBe(true);
    expect(measurement.recordedAt).toBe('2026-04-15');
    expect(measurement.recordedBy).toBe(recordedBy);
    expect(measurement.createdAt.toISOString()).toBe('2026-04-15T12:00:00.000Z');
    expect(BodyMeasurement.restore(measurement.toSnapshot()).toSnapshot()).toEqual(
      measurement.toSnapshot(),
    );

    const minimal = BodyMeasurement.recordMeasurement(
      {
        athleteId,
        weightKg: 68,
        recordedAt: '2026-04-10',
        recordedBy,
      },
      clock,
    );
    expect(minimal.heightCm).toBeNull();
    expect(minimal.bodyFatPct).toBeNull();
    expect(minimal.extraMetrics).toBeNull();
    expect(BodyMeasurement.restore(minimal.toSnapshot()).extraMetrics).toBeNull();
  });

  it('[PH-BM-02] should reject out-of-range weightKg (0, 251), heightCm (79, 251), bodyFatPct (1.9, 60.1), blank IDs and future/<2000 recordedAt', () => {
    for (const badWeight of [0, -5, 251, Number.NaN]) {
      expect(() =>
        BodyMeasurement.recordMeasurement(
          { athleteId, weightKg: badWeight, recordedAt: '2026-04-10', recordedBy },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_MEASUREMENT' }));
    }

    for (const badHeight of [79, 251, Number.NaN]) {
      expect(() =>
        BodyMeasurement.recordMeasurement(
          {
            athleteId,
            weightKg: 70,
            heightCm: badHeight,
            recordedAt: '2026-04-10',
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_MEASUREMENT' }));
    }

    for (const badBodyFat of [1.9, 60.1, Number.NaN]) {
      expect(() =>
        BodyMeasurement.recordMeasurement(
          {
            athleteId,
            weightKg: 70,
            bodyFatPct: badBodyFat,
            recordedAt: '2026-04-10',
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_MEASUREMENT' }));
    }

    expect(() =>
      BodyMeasurement.recordMeasurement(
        { athleteId: '  ', weightKg: 70, recordedAt: '2026-04-10', recordedBy },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_MEASUREMENT' }));

    for (const badDate of ['1999-12-31', '2026-04-16', '2026-02-29', 'not-a-date']) {
      expect(() =>
        BodyMeasurement.recordMeasurement(
          { athleteId, weightKg: 70, recordedAt: badDate, recordedBy },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_RECORDED_DATE' }));
    }
  });

  it('[PH-BM-03] should reject extraMetrics with > 20 keys, non-plain objects (array/Date), blank keys or nested non-primitive values with INVALID_EXTRA_METRICS', () => {
    const tooManyKeys = Object.fromEntries(
      Array.from({ length: 21 }, (_, idx) => [`metric_${idx}`, idx]),
    );

    const invalidMetricsCases: unknown[] = [
      ['not', 'a', 'plain', 'object'],
      new Date(),
      tooManyKeys,
      { '   ': 10 },
      { nestedObj: { a: 1 } },
      { badNum: Number.NaN },
      { tooLongStr: 'x'.repeat(201) },
    ];

    for (const badExtra of invalidMetricsCases) {
      expect(() =>
        BodyMeasurement.recordMeasurement(
          {
            athleteId,
            weightKg: 70,
            extraMetrics: badExtra as Record<string, number>,
            recordedAt: '2026-04-10',
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_EXTRA_METRICS' }));
    }
  });
});
