export function roundTo(value: number, decimals: number): number {
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new RangeError('decimals must be a non-negative integer');
  }
  if (value === 0) {
    return 0;
  }
  const factor = 10 ** decimals;
  const sign = value < 0 ? -1 : 1;
  const scaled = Math.round((Math.abs(value) + Number.EPSILON) * factor) / factor;
  const result = sign * scaled;
  return Object.is(result, -0) ? 0 : result;
}
