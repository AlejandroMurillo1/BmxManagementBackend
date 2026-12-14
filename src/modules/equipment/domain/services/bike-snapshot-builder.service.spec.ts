import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { aBikeSetup, aTireSpec } from '../../testing/equipment.fixtures';
import { WheelClass } from '../enums/wheel-class.enum';
import { BikeSnapshotBuilderService } from './bike-snapshot-builder.service';
import { GearingCalculatorService } from './gearing-calculator.service';

describe('BikeSnapshotBuilderService', () => {
  const builder = new BikeSnapshotBuilderService(new GearingCalculatorService());
  const rearTire = aTireSpec({
    id: '10000000-0000-4000-8000-000000000006',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
  });
  const frontTire185 = aTireSpec({
    id: '10000000-0000-4000-8000-000000000007',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.85',
    effectiveCircumferenceMm: 1570.73,
    effectiveDiameterIn: 19.68,
  });
  const frontTire160 = aTireSpec({
    id: '10000000-0000-4000-8000-000000000005',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.60',
    effectiveCircumferenceMm: 1530.84,
    effectiveDiameterIn: 19.18,
  });
  const capturedAt = new Date('2026-03-10T14:30:00.000Z');

  it('[EQ-SNAP-01] should build complete BikeSnapshotV1 using track-day PSI overrides and precomputed gearing', () => {
    const bike = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: frontTire185.id,
      defaultPsiFront: 85,
      defaultPsiRear: 90,
    });

    const snapshot = builder.build({
      bike,
      rearTire,
      frontTire: frontTire185,
      psiFront: 32,
      psiRear: 45,
      capturedAt,
    });

    expect(snapshot).toEqual({
      schemaVersion: 1,
      bikeSetupId: bike.id,
      name: 'Meybo Holeshot Pro',
      wheelClass: WheelClass.CLASS_20,
      frame: 'Meybo HSX Carbon',
      frameSize: 'Pro XXL',
      handlebar: 'Box One Carbon',
      handlebarRiseIn: 8.25,
      crankLengthMm: 175,
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTire: {
        id: rearTire.id,
        brand: 'Maxxis',
        model: 'Torch',
        sizeLabel: '20 x 1.75',
        effectiveCircumferenceMm: 1554.77,
        effectiveDiameterIn: 19.48,
      },
      frontTire: {
        id: frontTire185.id,
        brand: 'Maxxis',
        model: 'Torch',
        sizeLabel: '20 x 1.85',
        effectiveCircumferenceMm: 1570.73,
        effectiveDiameterIn: 19.68,
      },
      psiFront: 32,
      psiRear: 45,
      computedGearing: {
        rolloutM: 4.28,
        gearInches: 53.57,
        gainRatio: 3.89,
      },
      capturedAt: '2026-03-10T14:30:00.000Z',
    });
  });

  it('[EQ-SNAP-02] should fall back to bike defaultPsiFront/defaultPsiRear when track-day PSI is omitted or null', () => {
    const bike = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: frontTire185.id,
      defaultPsiFront: 82.5,
      defaultPsiRear: 88.5,
    });

    const omitted = builder.build({
      bike,
      rearTire,
      frontTire: frontTire185,
      capturedAt,
    });
    expect(omitted.psiFront).toBe(82.5);
    expect(omitted.psiRear).toBe(88.5);

    const explicitNull = builder.build({
      bike,
      rearTire,
      frontTire: frontTire185,
      psiFront: null,
      psiRear: null,
      capturedAt,
    });
    expect(explicitNull.psiFront).toBe(82.5);
    expect(explicitNull.psiRear).toBe(88.5);
  });

  it('[EQ-SNAP-03] should set psiFront and psiRear to null when omitted and bike has no defaults', () => {
    const bike = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: frontTire185.id,
      defaultPsiFront: null,
      defaultPsiRear: null,
    });

    const snapshot = builder.build({
      bike,
      rearTire,
      frontTire: frontTire185,
      capturedAt,
    });

    expect(snapshot.psiFront).toBeNull();
    expect(snapshot.psiRear).toBeNull();
  });

  it('[EQ-SNAP-04] should set frontTire to null when bike has no front tire configured', () => {
    const bike = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: null,
    });

    const snapshot = builder.build({
      bike,
      rearTire,
      frontTire: null,
      capturedAt,
    });

    expect(snapshot.frontTire).toBeNull();
  });

  it('[EQ-SNAP-05] should deep-freeze snapshot and remain completely unaffected by subsequent BikeSetup mutations or archiving', () => {
    const bike = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: frontTire185.id,
    });

    const snapshot = builder.build({
      bike,
      rearTire,
      frontTire: frontTire185,
      capturedAt,
    });

    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.computedGearing)).toBe(true);
    expect(Object.isFrozen(snapshot.rearTire)).toBe(true);
    expect(Object.isFrozen(snapshot.frontTire)).toBe(true);

    const laterClock = new FixedClock('2026-04-01T00:00:00.000Z');
    bike.update(
      { name: 'Modified Bike', chainringTeeth: 45, rearCogTeeth: 15 },
      rearTire,
      frontTire185,
      laterClock,
    );
    bike.archive(laterClock);

    expect(snapshot.name).toBe('Meybo Holeshot Pro');
    expect(snapshot.chainringTeeth).toBe(44);
    expect(snapshot.rearCogTeeth).toBe(16);
    expect(snapshot.computedGearing).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });
  });

  it('[EQ-SNAP-06] should compute gearing strictly from rearTire (changing frontTire never alters computedGearing)', () => {
    const bikeA = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: frontTire185.id,
    });
    const bikeB = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: frontTire160.id,
    });

    const snapA = builder.build({
      bike: bikeA,
      rearTire,
      frontTire: frontTire185,
      capturedAt,
    });
    const snapB = builder.build({
      bike: bikeB,
      rearTire,
      frontTire: frontTire160,
      capturedAt,
    });

    expect(snapA.computedGearing).toEqual(snapB.computedGearing);
  });

  it('[EQ-SNAP-07] should defensively reject non-positive PSI overrides or mismatched tire references with INVALID_BIKE_SETUP', () => {
    const bike = aBikeSetup({
      rearTireId: rearTire.id,
      frontTireId: frontTire185.id,
    });

    expect(() =>
      builder.build({
        bike,
        rearTire,
        frontTire: frontTire185,
        psiFront: 0,
        capturedAt,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'psiFront' },
      }),
    );

    expect(() =>
      builder.build({
        bike,
        rearTire,
        frontTire: frontTire185,
        psiRear: -10,
        capturedAt,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'psiRear' },
      }),
    );

    expect(() =>
      builder.build({
        bike,
        rearTire: frontTire160,
        frontTire: frontTire185,
        capturedAt,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'rearTireId' },
      }),
    );

    expect(() =>
      builder.build({
        bike,
        rearTire,
        frontTire: null,
        capturedAt,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'frontTireId' },
      }),
    );
  });
});
