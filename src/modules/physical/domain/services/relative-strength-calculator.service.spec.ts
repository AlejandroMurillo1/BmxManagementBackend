import { RelativeStrengthCalculatorService } from './relative-strength-calculator.service';

describe('RelativeStrengthCalculatorService (Pure Domain Service)', () => {
  const calculator = new RelativeStrengthCalculatorService();

  it('[PH-RS-01] [PH-RS-02] [PH-RS-04] should compute 1RM / bodyWeightKg rounded half-up to 2 decimal places', () => {
    // PH-RS-01: 140 / 70 = 2.00
    expect(calculator.computeRelativeStrength(140, 70)).toBe(2);

    // PH-RS-02: 125 / 68.5 = 1.8248... -> 1.82
    expect(calculator.computeRelativeStrength(125, 68.5)).toBe(1.82);

    // PH-RS-04: half-up rounding 100.5 / 60 = 1.675 -> 1.68
    expect(calculator.computeRelativeStrength(100.5, 60)).toBe(1.68);
  });

  it('[PH-RS-03] should return null when bodyWeightKg is null while still validating oneRmWeightKg', () => {
    expect(calculator.computeRelativeStrength(100, null)).toBeNull();

    expect(() => calculator.computeRelativeStrength(0, null)).toThrow(
      expect.objectContaining({ code: 'INVALID_WEIGHT' }),
    );
  });

  it('[PH-RS-05] should reject oneRmWeightKg <= 0, bodyWeightKg <= 0, NaN or Infinity with INVALID_WEIGHT', () => {
    for (const badOneRm of [0, -50, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => calculator.computeRelativeStrength(badOneRm, 70)).toThrow(
        expect.objectContaining({ code: 'INVALID_WEIGHT' }),
      );
    }

    for (const badBodyWeight of [0, -65, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => calculator.computeRelativeStrength(140, badBodyWeight)).toThrow(
        expect.objectContaining({ code: 'INVALID_WEIGHT' }),
      );
    }
  });
});
