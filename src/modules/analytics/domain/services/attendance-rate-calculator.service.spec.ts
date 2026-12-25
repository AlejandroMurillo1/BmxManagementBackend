import { AttendanceRateCalculatorService } from './attendance-rate-calculator.service';

describe('AttendanceRateCalculatorService', () => {
  const calculator = new AttendanceRateCalculatorService();

  it('should compute D14 attendance rate PRESENT / (PRESENT + ABSENT) * 100 ignoring INJURED and EXCUSED, or return null when denominator is 0', () => {
    expect(
      calculator.computeAttendanceRatePct({
        presentCount: 4,
        absentCount: 1,
        injuredCount: 2,
        excusedCount: 3,
      }),
    ).toBe(80);

    expect(
      calculator.computeAttendanceRatePct({
        presentCount: 2,
        absentCount: 1,
        injuredCount: 0,
        excusedCount: 0,
      }),
    ).toBe(66.67);

    expect(
      calculator.computeAttendanceRatePct({
        presentCount: 0,
        absentCount: 0,
        injuredCount: 1,
        excusedCount: 2,
      }),
    ).toBeNull();
  });

  it('should reject negative or non-integer attendance counts', () => {
    expect(() =>
      calculator.computeAttendanceRatePct({
        presentCount: -1,
        absentCount: 0,
        injuredCount: 0,
        excusedCount: 0,
      }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND_SAMPLE' }));
  });
});
