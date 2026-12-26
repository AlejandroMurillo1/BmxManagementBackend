import type { GearingInput } from '../value-objects/bike-snapshot';
import { GearingCalculatorService } from './gearing-calculator.service';

describe('GearingCalculatorService', () => {
  const calculator = new GearingCalculatorService();

  it('[EQ-GEAR-01] should compute Rollout, Gear Inches (California Gearing) and Gain Ratio for 44/16 on 20x1.75 (175mm cranks)', () => {
    const result = calculator.compute({
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireCircumferenceMm: 1554.77,
      rearTireDiameterIn: 19.48,
      crankLengthMm: 175,
    });

    expect(result).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });
  });

  it('[EQ-GEAR-02] should compute exact metrics for 43/16 on 20x1.60 (170mm cranks)', () => {
    const result = calculator.compute({
      chainringTeeth: 43,
      rearCogTeeth: 16,
      rearTireCircumferenceMm: 1530.84,
      rearTireDiameterIn: 19.18,
      crankLengthMm: 170,
    });

    expect(result).toEqual({
      rolloutM: 4.11,
      gearInches: 51.55,
      gainRatio: 3.85,
    });
  });

  it('[EQ-GEAR-03] should compute exact metrics for Cruiser 24" 41/18 on 24x1.75 (177.5mm cranks)', () => {
    const result = calculator.compute({
      chainringTeeth: 41,
      rearCogTeeth: 18,
      rearTireCircumferenceMm: 1872.08,
      rearTireDiameterIn: 23.46,
      crankLengthMm: 177.5,
    });

    expect(result).toEqual({
      rolloutM: 4.26,
      gearInches: 53.44,
      gainRatio: 3.82,
    });
  });

  it('[EQ-GEAR-04] should compute exact identity values on 1:1 ratio (16/16, 1000mm, 20in, 254mm cranks)', () => {
    const result = calculator.compute({
      chainringTeeth: 16,
      rearCogTeeth: 16,
      rearTireCircumferenceMm: 1000,
      rearTireDiameterIn: 20,
      crankLengthMm: 254,
    });

    expect(result).toEqual({
      rolloutM: 1,
      gearInches: 20,
      gainRatio: 1,
    });
  });

  it('[EQ-GEAR-05] should apply standard half-up rounding to 2 decimal places when third decimal is 5', () => {
    // ratio = 21 / 20 = 1.05
    // rolloutM = 1.05 * 1.48095...; with 1244mm and 20/16 (1.25): 1.25 * 1.244 = 1.555 -> 1.56
    const result = calculator.compute({
      chainringTeeth: 20,
      rearCogTeeth: 16,
      rearTireCircumferenceMm: 1244,
      rearTireDiameterIn: 16.044,
      crankLengthMm: 254,
    });

    // 1.25 * 1.244 = 1.555 -> 1.56
    // 1.25 * 16.044 = 20.055 -> 20.06
    // 1.25 * ((16.044 / 2) / 10) = 1.00275 -> 1.00
    expect(result).toEqual({
      rolloutM: 1.56,
      gearInches: 20.06,
      gainRatio: 1,
    });
  });

  it('[EQ-GEAR-06] should reject rearCogTeeth <= 0 with INVALID_GEARING_INPUT and details.field = rearCogTeeth', () => {
    for (const rearCogTeeth of [0, -16]) {
      expect(() =>
        calculator.compute({
          chainringTeeth: 44,
          rearCogTeeth,
          rearTireCircumferenceMm: 1554.77,
          rearTireDiameterIn: 19.48,
          crankLengthMm: 175,
        }),
      ).toThrow(
        expect.objectContaining({
          code: 'INVALID_GEARING_INPUT',
          details: { field: 'rearCogTeeth' },
        }),
      );
    }
  });

  it('[EQ-GEAR-07] should reject crankLengthMm <= 0 with INVALID_GEARING_INPUT and details.field = crankLengthMm', () => {
    for (const crankLengthMm of [0, -175]) {
      expect(() =>
        calculator.compute({
          chainringTeeth: 44,
          rearCogTeeth: 16,
          rearTireCircumferenceMm: 1554.77,
          rearTireDiameterIn: 19.48,
          crankLengthMm,
        }),
      ).toThrow(
        expect.objectContaining({
          code: 'INVALID_GEARING_INPUT',
          details: { field: 'crankLengthMm' },
        }),
      );
    }
  });

  it('[EQ-GEAR-08] should reject non-positive chainringTeeth, rearTireCircumferenceMm or rearTireDiameterIn', () => {
    const base: GearingInput = {
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireCircumferenceMm: 1554.77,
      rearTireDiameterIn: 19.48,
      crankLengthMm: 175,
    };

    expect(() => calculator.compute({ ...base, chainringTeeth: 0 })).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'chainringTeeth' },
      }),
    );

    expect(() => calculator.compute({ ...base, rearTireCircumferenceMm: 0 })).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'rearTireCircumferenceMm' },
      }),
    );

    expect(() => calculator.compute({ ...base, rearTireDiameterIn: -1 })).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'rearTireDiameterIn' },
      }),
    );
  });

  it('[EQ-GEAR-09] should reject non-integer teeth counts, NaN and Infinity across all fields', () => {
    const base: GearingInput = {
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireCircumferenceMm: 1554.77,
      rearTireDiameterIn: 19.48,
      crankLengthMm: 175,
    };

    expect(() => calculator.compute({ ...base, chainringTeeth: 44.5 })).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'chainringTeeth' },
      }),
    );

    expect(() => calculator.compute({ ...base, rearCogTeeth: 16.2 })).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'rearCogTeeth' },
      }),
    );

    expect(() => calculator.compute({ ...base, crankLengthMm: Number.NaN })).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'crankLengthMm' },
      }),
    );

    expect(() =>
      calculator.compute({
        ...base,
        rearTireCircumferenceMm: Number.POSITIVE_INFINITY,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'rearTireCircumferenceMm' },
      }),
    );

    expect(() =>
      calculator.compute({
        ...base,
        rearTireDiameterIn: Number.NEGATIVE_INFINITY,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_GEARING_INPUT',
        details: { field: 'rearTireDiameterIn' },
      }),
    );
  });

  it('[EQ-GEAR-10] should be pure, deterministic, freeze output and never mutate the input object', () => {
    const input: GearingInput = Object.freeze({
      chainringTeeth: 44,
      rearCogTeeth: 16,
      rearTireCircumferenceMm: 1554.77,
      rearTireDiameterIn: 19.48,
      crankLengthMm: 175,
    });

    const first = calculator.compute(input);
    const second = calculator.compute(input);

    expect(first).toEqual(second);
    expect(Object.isFrozen(first)).toBe(true);
  });
});
