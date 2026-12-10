import { NumericTransformer } from './numeric.transformer';

describe('NumericTransformer', () => {
  const transformer = new NumericTransformer();

  it('[SH-NUM-01] should parse string decimal from PostgreSQL into number', () => {
    expect(transformer.from('1554.77')).toBe(1554.77);
  });

  it('[SH-NUM-02] should preserve null and undefined as null in both directions', () => {
    expect(transformer.from(null)).toBeNull();
    expect(transformer.from(undefined)).toBeNull();
    expect(transformer.to(null)).toBeNull();
    expect(transformer.to(undefined)).toBeNull();
  });

  it('[SH-NUM-03] should pass finite numbers straight through on to()', () => {
    expect(transformer.to(4.5)).toBe(4.5);
  });

  it('[SH-NUM-04] should throw TypeError when PostgreSQL returns a non-numeric string', () => {
    expect(() => transformer.from('abc')).toThrow(TypeError);
  });
});
