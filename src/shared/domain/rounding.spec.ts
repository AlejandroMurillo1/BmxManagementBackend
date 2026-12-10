import { roundTo } from './rounding';

describe('roundTo', () => {
  it('[SH-RND-01] should round a standard positive decimal to 2 places', () => {
    expect(roundTo(4.27562, 2)).toBe(4.28);
  });

  it('[SH-RND-02] should handle classic binary floating-point edge case 1.005 to 1.01', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
  });

  it('[SH-RND-03] should round half-up on 51.54625 to 51.55', () => {
    expect(roundTo(51.54625, 2)).toBe(51.55);
  });

  it('[SH-RND-04] should handle zero and negative values accurately (never returning -0)', () => {
    expect(roundTo(0, 2)).toBe(0);
    expect(Object.is(roundTo(-0.001, 2), 0)).toBe(true);
    expect(roundTo(-1.234, 2)).toBe(-1.23);
  });

  it('[SH-RND-05] should throw RangeError when decimals is negative or non-integer', () => {
    expect(() => roundTo(1.23, -1)).toThrow(RangeError);
    expect(() => roundTo(1.23, 1.5)).toThrow(RangeError);
    expect(() => roundTo(1.23, Number.NaN)).toThrow(RangeError);
  });
});
