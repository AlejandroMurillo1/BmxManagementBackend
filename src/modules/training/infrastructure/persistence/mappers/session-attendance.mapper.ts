import { SessionAttendance } from '../../../domain/entities/session-attendance.entity';
import { SessionAttendanceOrmEntity } from '../entities/session-attendance.orm-entity';

export class SessionAttendanceMapper {
  static toDomain(orm: SessionAttendanceOrmEntity): SessionAttendance {
    return SessionAttendance.restore({
      id: orm.id,
      sessionId: orm.sessionId,
      athleteId: orm.athleteId,
      rsvpStatus: orm.rsvpStatus,
      rsvpAt: orm.rsvpAt ?? null,
      actualStatus: orm.actualStatus ?? null,
      rpeFatigue: orm.rpeFatigue ?? null,
      athleteNotes: orm.athleteNotes ?? null,
      confirmedBy: orm.confirmedBy ?? null,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: SessionAttendance): SessionAttendanceOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new SessionAttendanceOrmEntity();
    orm.id = snap.id;
    orm.sessionId = snap.sessionId;
    orm.athleteId = snap.athleteId;
    orm.rsvpStatus = snap.rsvpStatus;
    orm.rsvpAt = snap.rsvpAt;
    orm.actualStatus = snap.actualStatus;
    orm.rpeFatigue = snap.rpeFatigue;
    orm.athleteNotes = snap.athleteNotes;
    orm.confirmedBy = snap.confirmedBy;
    orm.updatedAt = snap.updatedAt;
    return orm;
  }
}
