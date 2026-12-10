import { CORRELATION_ID_HEADER, resolveCorrelationId } from './correlation-id';

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('resolveCorrelationId', () => {
  it('should export standard header constant x-correlation-id', () => {
    expect(CORRELATION_ID_HEADER).toBe('x-correlation-id');
  });

  it('[SH-CID-01] should reuse a valid UUID header', () => {
    const incoming = '550e8400-e29b-41d4-a716-446655440000';
    expect(resolveCorrelationId(incoming)).toBe(incoming);
  });

  it('[SH-CID-02] should reuse an alphanumeric-hyphen header of 8..64 chars', () => {
    const incoming = 'abc-DEF-12345678';
    expect(resolveCorrelationId(incoming)).toBe(incoming);
  });

  it('[SH-CID-03] should generate a fresh UUID v4 when header is missing or empty', () => {
    expect(resolveCorrelationId(undefined)).toMatch(UUID_V4_REGEX);
    expect(resolveCorrelationId('')).toMatch(UUID_V4_REGEX);
    expect(resolveCorrelationId('short')).toMatch(UUID_V4_REGEX);
  });

  it('[SH-CID-04] should pick the first array element when valid, or fallback to new UUID', () => {
    expect(resolveCorrelationId(['id1-xxxxxxxx', 'id2-yyyyyyyy'])).toBe('id1-xxxxxxxx');
    expect(resolveCorrelationId([])).toMatch(UUID_V4_REGEX);
  });

  it('[SH-CID-05] should discard injected or oversized headers (>64 chars) and generate a new UUID', () => {
    expect(resolveCorrelationId('abc\n<script>alert(1)</script>')).toMatch(UUID_V4_REGEX);
    expect(resolveCorrelationId('a'.repeat(65))).toMatch(UUID_V4_REGEX);
  });
});
