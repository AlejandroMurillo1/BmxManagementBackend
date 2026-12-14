import { TrainingLoadCalculatorService } from './training-load-calculator.service';

describe('TrainingLoadCalculatorService', () => {
  const calculator = new TrainingLoadCalculatorService();

  it('[TR-SRPE-01] should compute sRPE = rpeFatigue * durationMinutes (7 * 60 = 420)', () => {
    expect(calculator.computeSrpe(7, 60)).toBe(420);
  });

  it('[TR-SRPE-02] should compute exact boundary values (1 * 1 = 1 and 10 * 600 = 6000)', () => {
    expect(calculator.computeSrpe(1, 1)).toBe(1);
    expect(calculator.computeSrpe(10, 600)).toBe(6000);
  });

  it('[TR-SRPE-03] should return null when either rpeFatigue or durationMinutes is null', () => {
    expect(calculator.computeSrpe(null, 60)).toBeNull();
    expect(calculator.computeSrpe(7, null)).toBeNull();
    expect(calculator.computeSrpe(null, null)).toBeNull();
  });

  it('[TR-SRPE-04] should reject out-of-range or non-integer rpeFatigue with INVALID_RPE', () => {
    for (const badRpe of [0, 11, -1, 7.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => calculator.computeSrpe(badRpe, 60)).toThrow(
        expect.objectContaining({ code: 'INVALID_RPE' }),
      );
    }
  });

  it('[TR-SRPE-05] should reject non-positive or non-integer durationMinutes with INVALID_DURATION', () => {
    for (const badDuration of [0, -5, 45.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => calculator.computeSrpe(7, badDuration)).toThrow(
        expect.objectContaining({ code: 'INVALID_DURATION' }),
      );
    }
  });
});
