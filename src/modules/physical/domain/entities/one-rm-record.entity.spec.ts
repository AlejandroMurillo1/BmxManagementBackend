import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { MeasurementMethod } from '../enums/measurement-method.enum';
import { OneRmRecord } from './one-rm-record.entity';

describe('OneRmRecord entity', () => {
  const clock = new FixedClock('2026-04-15T12:00:00.000Z');
  const athleteId = '550e8400-e29b-41d4-a716-446655440011';
  const exerciseId = '40000000-0000-4000-8000-000000000001';
  const recordedBy = '550e8400-e29b-41d4-a716-446655440001';

  it('[PH-RM-01] should record a valid 1RM strength test rounding weightKg to 2 decimals and normalizing optional notes', () => {
    const record = OneRmRecord.recordStrengthTest(
      {
        athleteId,
        exerciseId,
        weightKg: 142.5,
        measurementMethod: MeasurementMethod.ENCODER,
        isVerified: true,
        recordedAt: '2026-04-15',
        recordedBy,
        notes: '  Velocidad media propulsiva 0.32 m/s  ',
      },
      clock,
    );

    expect(record.id).toBeDefined();
    expect(record.athleteId).toBe(athleteId);
    expect(record.exerciseId).toBe(exerciseId);
    expect(record.weightKg).toBe(142.5);
    expect(record.measurementMethod).toBe(MeasurementMethod.ENCODER);
    expect(record.isVerified).toBe(true);
    expect(record.recordedAt).toBe('2026-04-15');
    expect(record.recordedBy).toBe(recordedBy);
    expect(record.notes).toBe('Velocidad media propulsiva 0.32 m/s');
    expect(record.createdAt.toISOString()).toBe('2026-04-15T12:00:00.000Z');
    expect(OneRmRecord.restore(record.toSnapshot()).toSnapshot()).toEqual(
      record.toSnapshot(),
    );

    const blankNotes = OneRmRecord.recordStrengthTest(
      {
        athleteId,
        exerciseId,
        weightKg: 500,
        measurementMethod: MeasurementMethod.DIRECT_TEST,
        isVerified: false,
        recordedAt: '2000-01-01',
        recordedBy,
        notes: '   ',
      },
      clock,
    );
    expect(blankNotes.notes).toBeNull();

    const omittedNotes = OneRmRecord.recordStrengthTest(
      {
        athleteId,
        exerciseId,
        weightKg: 100,
        measurementMethod: MeasurementMethod.ESTIMATED,
        isVerified: false,
        recordedAt: '2026-04-10',
        recordedBy,
      },
      clock,
    );
    expect(omittedNotes.notes).toBeNull();
  });

  it('[PH-RM-02] should reject weightKg <= 0 or > 500, future or < 2000-01-01 or impossible calendar recordedAt, blank IDs, and notes > 1000 chars', () => {
    for (const badWeight of [0, -10, 500.01, Number.NaN]) {
      expect(() =>
        OneRmRecord.recordStrengthTest(
          {
            athleteId,
            exerciseId,
            weightKg: badWeight,
            measurementMethod: MeasurementMethod.DIRECT_TEST,
            isVerified: false,
            recordedAt: '2026-04-10',
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_WEIGHT' }));
    }

    for (const badDate of ['1999-12-31', '2026-04-16', '2026-02-30', '15/04/2026']) {
      expect(() =>
        OneRmRecord.recordStrengthTest(
          {
            athleteId,
            exerciseId,
            weightKg: 120,
            measurementMethod: MeasurementMethod.ESTIMATED,
            isVerified: false,
            recordedAt: badDate,
            recordedBy,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_RECORDED_DATE' }));
    }

    expect(() =>
      OneRmRecord.recordStrengthTest(
        {
          athleteId: '  ',
          exerciseId,
          weightKg: 120,
          measurementMethod: MeasurementMethod.DIRECT_TEST,
          isVerified: false,
          recordedAt: '2026-04-10',
          recordedBy,
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_WEIGHT' }));

    expect(() =>
      OneRmRecord.recordStrengthTest(
        {
          athleteId,
          exerciseId,
          weightKg: 120,
          measurementMethod: MeasurementMethod.DIRECT_TEST,
          isVerified: false,
          recordedAt: '2026-04-10',
          recordedBy,
          notes: 'x'.repeat(1001),
        },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_WEIGHT' }));
  });
});
