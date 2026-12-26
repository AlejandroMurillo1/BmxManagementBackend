import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { WheelClass } from '../enums/wheel-class.enum';
import { BikeSetup } from './bike-setup.entity';
import { TireSpec } from './tire-spec.entity';

describe('BikeSetup entity', () => {
  const athleteId = '550e8400-e29b-41d4-a716-446655440010';
  const tire20Rear = TireSpec.restore({
    id: '10000000-0000-4000-8000-000000000006',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
    isSystemDefault: true,
  });
  const tire20Front = TireSpec.restore({
    id: '10000000-0000-4000-8000-000000000007',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.85',
    effectiveCircumferenceMm: 1570.73,
    effectiveDiameterIn: 19.68,
    isSystemDefault: true,
  });
  const tire24 = TireSpec.restore({
    id: '10000000-0000-4000-8000-000000000008',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '24 x 1.75',
    effectiveCircumferenceMm: 1872.08,
    effectiveDiameterIn: 23.46,
    isSystemDefault: true,
  });

  it('[EQ-BIKE-01] should create active non-primary CLASS_20 BikeSetup with compatible 20" tires and round-trip via restore', () => {
    const clock = new FixedClock('2026-02-01T10:00:00.000Z');
    const bike = BikeSetup.create(
      {
        athleteId,
        name: '  Meybo Holeshot Carbon  ',
        wheelClass: WheelClass.CLASS_20,
        frame: '  Meybo HSX  ',
        frameSize: ' Pro XXL ',
        handlebar: ' Box One ',
        handlebarRiseIn: 8.25,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        defaultPsiFront: 85,
        defaultPsiRear: 90,
      },
      tire20Rear,
      tire20Front,
      clock,
    );

    expect(bike.id).toBeDefined();
    expect(bike.athleteId).toBe(athleteId);
    expect(bike.name).toBe('Meybo Holeshot Carbon');
    expect(bike.wheelClass).toBe(WheelClass.CLASS_20);
    expect(bike.frame).toBe('Meybo HSX');
    expect(bike.frameSize).toBe('Pro XXL');
    expect(bike.handlebar).toBe('Box One');
    expect(bike.handlebarRiseIn).toBe(8.25);
    expect(bike.crankLengthMm).toBe(175);
    expect(bike.chainringTeeth).toBe(44);
    expect(bike.rearCogTeeth).toBe(16);
    expect(bike.rearTireId).toBe(tire20Rear.id);
    expect(bike.frontTireId).toBe(tire20Front.id);
    expect(bike.defaultPsiFront).toBe(85);
    expect(bike.defaultPsiRear).toBe(90);
    expect(bike.isActive).toBe(true);
    expect(bike.isPrimary).toBe(false);
    expect(bike.createdAt.toISOString()).toBe('2026-02-01T10:00:00.000Z');
    expect(bike.updatedAt.toISOString()).toBe('2026-02-01T10:00:00.000Z');

    const restored = BikeSetup.restore(bike.toSnapshot());
    expect(restored.toSnapshot()).toEqual(bike.toSnapshot());
  });

  it('[EQ-BIKE-02] should reject CLASS_20 with 24" rear tire and CRUISER_24 with 20" rear tire with TIRE_WHEEL_CLASS_MISMATCH', () => {
    const clock = new FixedClock('2026-02-01T10:00:00.000Z');

    expect(() =>
      BikeSetup.create(
        {
          athleteId,
          name: 'Bad 20',
          wheelClass: WheelClass.CLASS_20,
          crankLengthMm: 175,
          chainringTeeth: 44,
          rearCogTeeth: 16,
        },
        tire24,
        null,
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'TIRE_WHEEL_CLASS_MISMATCH' }));

    expect(() =>
      BikeSetup.create(
        {
          athleteId,
          name: 'Bad Cruiser',
          wheelClass: WheelClass.CRUISER_24,
          crankLengthMm: 175,
          chainringTeeth: 41,
          rearCogTeeth: 18,
        },
        tire20Rear,
        null,
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'TIRE_WHEEL_CLASS_MISMATCH' }));
  });

  it('[EQ-BIKE-03] should reject front tire incompatible with wheelClass with TIRE_WHEEL_CLASS_MISMATCH', () => {
    const clock = new FixedClock('2026-02-01T10:00:00.000Z');

    expect(() =>
      BikeSetup.create(
        {
          athleteId,
          name: 'Mismatched Front',
          wheelClass: WheelClass.CLASS_20,
          crankLengthMm: 175,
          chainringTeeth: 44,
          rearCogTeeth: 16,
        },
        tire20Rear,
        tire24,
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'TIRE_WHEEL_CLASS_MISMATCH' }));
  });

  it('[EQ-BIKE-04] should accept null front tire and normalize empty optional strings to null', () => {
    const clock = new FixedClock('2026-02-01T10:00:00.000Z');
    const bike = BikeSetup.create(
      {
        athleteId,
        name: 'Cruiser Pro',
        wheelClass: WheelClass.CRUISER_24,
        frame: '   ',
        frameSize: '',
        handlebar: null,
        crankLengthMm: 177.5,
        chainringTeeth: 41,
        rearCogTeeth: 18,
      },
      tire24,
      null,
      clock,
    );

    expect(bike.frontTireId).toBeNull();
    expect(bike.frame).toBeNull();
    expect(bike.frameSize).toBeNull();
    expect(bike.handlebar).toBeNull();
    expect(bike.handlebarRiseIn).toBeNull();
    expect(bike.defaultPsiFront).toBeNull();
    expect(bike.defaultPsiRear).toBeNull();
  });

  it('[EQ-BIKE-05] should reject invalid name, dimensions, teeth, crankLength, handlebarRiseIn, PSI or primary+inactive state with INVALID_BIKE_SETUP', () => {
    const clock = new FixedClock('2026-02-01T10:00:00.000Z');
    const validBase = {
      athleteId,
      name: 'Race Bike',
      wheelClass: WheelClass.CLASS_20,
      crankLengthMm: 175,
      chainringTeeth: 44,
      rearCogTeeth: 16,
    };

    const invalidCases: Array<[Record<string, unknown>, string]> = [
      [{ athleteId: '   ' }, 'athleteId'],
      [{ name: '   ' }, 'name'],
      [{ name: 'x'.repeat(81) }, 'name'],
      [{ frame: 'f'.repeat(81) }, 'frame'],
      [{ frameSize: 's'.repeat(21) }, 'frameSize'],
      [{ handlebar: 'h'.repeat(81) }, 'handlebar'],
      [{ handlebarRiseIn: -0.1 }, 'handlebarRiseIn'],
      [{ handlebarRiseIn: 15.1 }, 'handlebarRiseIn'],
      [{ crankLengthMm: 0 }, 'crankLengthMm'],
      [{ crankLengthMm: -170 }, 'crankLengthMm'],
      [{ chainringTeeth: 0 }, 'chainringTeeth'],
      [{ chainringTeeth: 44.5 }, 'chainringTeeth'],
      [{ rearCogTeeth: 0 }, 'rearCogTeeth'],
      [{ defaultPsiFront: 0 }, 'defaultPsiFront'],
      [{ defaultPsiRear: -10 }, 'defaultPsiRear'],
    ];

    for (const [override, expectedField] of invalidCases) {
      expect(() =>
        BikeSetup.create({ ...validBase, ...override }, tire20Rear, null, clock),
      ).toThrow(
        expect.objectContaining({
          code: 'INVALID_BIKE_SETUP',
          details: { field: expectedField },
        }),
      );
    }

    const validBike = BikeSetup.create(validBase, tire20Rear, null, clock);
    expect(() =>
      BikeSetup.restore({
        ...validBike.toSnapshot(),
        isPrimary: true,
        isActive: false,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_BIKE_SETUP' }));
  });

  it('[EQ-BIKE-06] should markPrimary and unmarkPrimary updating flags and updatedAt timestamp', () => {
    const t0 = new FixedClock('2026-02-01T10:00:00.000Z');
    const t1 = new FixedClock('2026-02-02T11:00:00.000Z');
    const t2 = new FixedClock('2026-02-03T12:00:00.000Z');

    const bike = BikeSetup.create(
      {
        athleteId,
        name: 'Race 1',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
      },
      tire20Rear,
      null,
      t0,
    );

    bike.markPrimary(t1);
    expect(bike.isPrimary).toBe(true);
    expect(bike.updatedAt.toISOString()).toBe('2026-02-02T11:00:00.000Z');

    bike.unmarkPrimary(t2);
    expect(bike.isPrimary).toBe(false);
    expect(bike.updatedAt.toISOString()).toBe('2026-02-03T12:00:00.000Z');
  });

  it('[EQ-BIKE-07] should reject markPrimary on an archived bike with BIKE_SETUP_ARCHIVED', () => {
    const clock = new FixedClock('2026-02-01T10:00:00.000Z');
    const bike = BikeSetup.create(
      {
        athleteId,
        name: 'Old Bike',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
      },
      tire20Rear,
      null,
      clock,
    );
    bike.archive(clock);

    expect(() => bike.markPrimary(clock)).toThrow(
      expect.objectContaining({ code: 'BIKE_SETUP_ARCHIVED' }),
    );
  });

  it('[EQ-BIKE-08] should set both isActive=false and isPrimary=false when archiving a primary bike', () => {
    const t0 = new FixedClock('2026-02-01T10:00:00.000Z');
    const t1 = new FixedClock('2026-02-05T15:00:00.000Z');
    const bike = BikeSetup.create(
      {
        athleteId,
        name: 'Primary Bike',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
      },
      tire20Rear,
      null,
      t0,
    );
    bike.markPrimary(t0);
    bike.archive(t1);

    expect(bike.isActive).toBe(false);
    expect(bike.isPrimary).toBe(false);
    expect(bike.updatedAt.toISOString()).toBe('2026-02-05T15:00:00.000Z');
  });

  it('[EQ-BIKE-09] should reject update on an archived bike with BIKE_SETUP_ARCHIVED', () => {
    const clock = new FixedClock('2026-02-01T10:00:00.000Z');
    const bike = BikeSetup.create(
      {
        athleteId,
        name: 'Old Bike',
        wheelClass: WheelClass.CLASS_20,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
      },
      tire20Rear,
      null,
      clock,
    );
    bike.archive(clock);

    expect(() => bike.update({ name: 'Renamed' }, tire20Rear, null, clock)).toThrow(
      expect.objectContaining({ code: 'BIKE_SETUP_ARCHIVED' }),
    );
  });

  it('[EQ-BIKE-10] should update partial fields atomically and reject changing wheelClass when tires are incompatible without mutating state', () => {
    const t0 = new FixedClock('2026-02-01T10:00:00.000Z');
    const t1 = new FixedClock('2026-02-02T10:00:00.000Z');
    const bike = BikeSetup.create(
      {
        athleteId,
        name: '20 Inch Bike',
        wheelClass: WheelClass.CLASS_20,
        frame: 'Meybo',
        handlebarRiseIn: 8,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        defaultPsiFront: 80,
        defaultPsiRear: 85,
      },
      tire20Rear,
      tire20Front,
      t0,
    );

    expect(() =>
      bike.update({ wheelClass: WheelClass.CRUISER_24 }, tire20Rear, tire20Front, t1),
    ).toThrow(expect.objectContaining({ code: 'TIRE_WHEEL_CLASS_MISMATCH' }));

    // State must remain completely unchanged after failed update
    expect(bike.wheelClass).toBe(WheelClass.CLASS_20);
    expect(bike.updatedAt.toISOString()).toBe('2026-02-01T10:00:00.000Z');

    // Valid partial update including switching to Cruiser with 24" tire and clearing optional fields
    bike.update(
      {
        name: 'Converted Cruiser',
        wheelClass: WheelClass.CRUISER_24,
        frame: null,
        handlebarRiseIn: null,
        chainringTeeth: 41,
        rearCogTeeth: 18,
        defaultPsiFront: null,
      },
      tire24,
      null,
      t1,
    );

    expect(bike.name).toBe('Converted Cruiser');
    expect(bike.wheelClass).toBe(WheelClass.CRUISER_24);
    expect(bike.rearTireId).toBe(tire24.id);
    expect(bike.frontTireId).toBeNull();
    expect(bike.frame).toBeNull();
    expect(bike.handlebarRiseIn).toBeNull();
    expect(bike.defaultPsiFront).toBeNull();
    expect(bike.defaultPsiRear).toBe(85);
    expect(bike.chainringTeeth).toBe(41);
    expect(bike.rearCogTeeth).toBe(18);
    expect(bike.updatedAt.toISOString()).toBe('2026-02-02T10:00:00.000Z');
  });
});
