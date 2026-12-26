import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { ActualAttendanceStatus } from '../enums/actual-attendance-status.enum';
import { RsvpStatus } from '../enums/rsvp-status.enum';
import { SessionAttendance } from './session-attendance.entity';

describe('SessionAttendance entity', () => {
  const sessionId = '30000000-0000-4000-8000-000000000001';
  const athleteId = '550e8400-e29b-41d4-a716-446655440010';
  const coachUserId = '550e8400-e29b-41d4-a716-446655440020';
  const t0 = new FixedClock('2026-03-10T08:00:00.000Z');
  const t1 = new FixedClock('2026-03-11T09:00:00.000Z');
  const t2 = new FixedClock('2026-03-12T17:00:00.000Z');

  it('[TR-ATT-01] should create PENDING attendance with null rsvpAt, actualStatus, rpeFatigue and confirmedBy', () => {
    const att = SessionAttendance.createPending(sessionId, athleteId, t0);

    expect(att.id).toBeDefined();
    expect(att.sessionId).toBe(sessionId);
    expect(att.athleteId).toBe(athleteId);
    expect(att.rsvpStatus).toBe(RsvpStatus.PENDING);
    expect(att.rsvpAt).toBeNull();
    expect(att.actualStatus).toBeNull();
    expect(att.rpeFatigue).toBeNull();
    expect(att.athleteNotes).toBeNull();
    expect(att.confirmedBy).toBeNull();
    expect(att.updatedAt.toISOString()).toBe('2026-03-10T08:00:00.000Z');
    expect(SessionAttendance.restore(att.toSnapshot()).toSnapshot()).toEqual(
      att.toSnapshot(),
    );
  });

  it('[TR-ATT-02] should create autonomous attendance with GOING, rsvpAt=now, PRESENT and confirmedBy=creator', () => {
    const att = SessionAttendance.createAutonomousPresent(
      sessionId,
      athleteId,
      coachUserId,
      t0,
    );

    expect(att.rsvpStatus).toBe(RsvpStatus.GOING);
    expect(att.rsvpAt?.toISOString()).toBe('2026-03-10T08:00:00.000Z');
    expect(att.actualStatus).toBe(ActualAttendanceStatus.PRESENT);
    expect(att.confirmedBy).toBe(coachUserId);
    expect(att.rpeFatigue).toBeNull();
  });

  it('[TR-ATT-03] should transition RSVP between GOING and NOT_GOING updating rsvpAt and updatedAt', () => {
    const att = SessionAttendance.createPending(sessionId, athleteId, t0);

    att.recordRsvp(RsvpStatus.GOING, t1);
    expect(att.rsvpStatus).toBe(RsvpStatus.GOING);
    expect(att.rsvpAt?.toISOString()).toBe('2026-03-11T09:00:00.000Z');

    att.recordRsvp(RsvpStatus.NOT_GOING, t2);
    expect(att.rsvpStatus).toBe(RsvpStatus.NOT_GOING);
    expect(att.rsvpAt?.toISOString()).toBe('2026-03-12T17:00:00.000Z');
    expect(att.updatedAt.toISOString()).toBe('2026-03-12T17:00:00.000Z');
  });

  it('[TR-ATT-04] [TR-ATT-06] should allow coach to confirm PRESENT regardless of prior NOT_GOING RSVP (confirmation is source of truth)', () => {
    const att = SessionAttendance.createPending(sessionId, athleteId, t0);
    att.recordRsvp(RsvpStatus.NOT_GOING, t1);

    att.confirmActualAttendance(ActualAttendanceStatus.PRESENT, coachUserId, t2);
    expect(att.actualStatus).toBe(ActualAttendanceStatus.PRESENT);
    expect(att.confirmedBy).toBe(coachUserId);
    expect(att.rsvpStatus).toBe(RsvpStatus.NOT_GOING);
  });

  it('[TR-ATT-05] should automatically clear rpeFatigue to null when confirming non-PRESENT status on previously PRESENT row', () => {
    const att = SessionAttendance.createPending(sessionId, athleteId, t0);
    att.confirmActualAttendance(ActualAttendanceStatus.PRESENT, coachUserId, t1);
    att.recordPerceivedFatigue(8, 'Piernas cargadas', t1);
    expect(att.rpeFatigue).toBe(8);

    att.confirmActualAttendance(ActualAttendanceStatus.ABSENT, coachUserId, t2);
    expect(att.actualStatus).toBe(ActualAttendanceStatus.ABSENT);
    expect(att.rpeFatigue).toBeNull();
  });

  it('[TR-ATT-07] [TR-ATT-10] should record fatigue (1..10) and athleteNotes (<= 1000 chars) when PRESENT', () => {
    const att = SessionAttendance.createAutonomousPresent(
      sessionId,
      athleteId,
      coachUserId,
      t0,
    );

    att.recordPerceivedFatigue(8, '  piernas cargadas  ', t1);
    expect(att.rpeFatigue).toBe(8);
    expect(att.athleteNotes).toBe('piernas cargadas');

    att.recordPerceivedFatigue(1, 'n'.repeat(1000), t2);
    expect(att.rpeFatigue).toBe(1);
    expect(att.athleteNotes).toHaveLength(1000);

    att.recordPerceivedFatigue(10, '   ', t2);
    expect(att.rpeFatigue).toBe(10);
    expect(att.athleteNotes).toBeNull();
  });

  it('[TR-ATT-08] should reject reportFatigue when actualStatus is null, ABSENT, INJURED or EXCUSED with ATTENDANCE_NOT_PRESENT', () => {
    const unconfirmed = SessionAttendance.createPending(sessionId, athleteId, t0);
    expect(() => unconfirmed.recordPerceivedFatigue(7, null, t1)).toThrow(
      expect.objectContaining({ code: 'ATTENDANCE_NOT_PRESENT' }),
    );

    for (const nonPresent of [
      ActualAttendanceStatus.ABSENT,
      ActualAttendanceStatus.INJURED,
      ActualAttendanceStatus.EXCUSED,
    ]) {
      const att = SessionAttendance.createPending(sessionId, athleteId, t0);
      att.confirmActualAttendance(nonPresent, coachUserId, t1);
      expect(() => att.recordPerceivedFatigue(7, null, t2)).toThrow(
        expect.objectContaining({ code: 'ATTENDANCE_NOT_PRESENT' }),
      );
    }
  });

  it('[TR-ATT-09] [TR-ATT-11] should reject invalid RPE (0, 11, 7.5), notes > 1000 chars or blank IDs', () => {
    const att = SessionAttendance.createAutonomousPresent(
      sessionId,
      athleteId,
      coachUserId,
      t0,
    );

    for (const badRpe of [0, 11, -3, 7.5, Number.NaN]) {
      expect(() => att.recordPerceivedFatigue(badRpe, null, t1)).toThrow(
        expect.objectContaining({ code: 'INVALID_RPE' }),
      );
    }

    expect(() => att.recordPerceivedFatigue(7, 'x'.repeat(1001), t1)).toThrow(
      expect.objectContaining({ code: 'INVALID_ATTENDANCE_NOTES' }),
    );

    expect(() => SessionAttendance.createPending('  ', athleteId, t0)).toThrow(
      expect.objectContaining({ code: 'INVALID_SESSION' }),
    );
    expect(() => SessionAttendance.createPending(sessionId, '  ', t0)).toThrow(
      expect.objectContaining({ code: 'INVALID_SESSION' }),
    );
    expect(() =>
      att.confirmActualAttendance(ActualAttendanceStatus.PRESENT, '  ', t1),
    ).toThrow(
      expect.objectContaining({ code: 'INVALID_SESSION' }),
    );
  });
});
