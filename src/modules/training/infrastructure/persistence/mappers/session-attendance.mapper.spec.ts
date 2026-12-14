import { ActualAttendanceStatus } from '../../../domain/enums/actual-attendance-status.enum';
import { RsvpStatus } from '../../../domain/enums/rsvp-status.enum';
import { aSessionAttendance } from '../../../testing/training.fixtures';
import { SessionAttendanceOrmEntity } from '../entities/session-attendance.orm-entity';
import { SessionAttendanceMapper } from './session-attendance.mapper';

describe('SessionAttendanceMapper', () => {
  it('[TR-MAP-03] should round-trip pending and confirmed SessionAttendance <-> SessionAttendanceOrmEntity', () => {
    const pending = aSessionAttendance();
    const pendingOrm = SessionAttendanceMapper.toOrm(pending);
    expect(pendingOrm).toBeInstanceOf(SessionAttendanceOrmEntity);
    expect(pendingOrm.rsvpAt).toBeNull();
    expect(pendingOrm.actualStatus).toBeNull();
    expect(SessionAttendanceMapper.toDomain(pendingOrm).toSnapshot()).toEqual(
      pending.toSnapshot(),
    );

    const confirmed = aSessionAttendance({
      rsvpStatus: RsvpStatus.GOING,
      rsvpAt: new Date('2026-03-09T10:00:00.000Z'),
      actualStatus: ActualAttendanceStatus.PRESENT,
      rpeFatigue: 8,
      athleteNotes: 'Buena chispa',
      confirmedBy: '550e8400-e29b-41d4-a716-446655440001',
    });
    const confirmedOrm = SessionAttendanceMapper.toOrm(confirmed);
    expect(SessionAttendanceMapper.toDomain(confirmedOrm).toSnapshot()).toEqual(
      confirmed.toSnapshot(),
    );
  });
});
