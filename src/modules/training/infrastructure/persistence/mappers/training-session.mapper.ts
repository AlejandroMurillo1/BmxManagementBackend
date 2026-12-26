import { TrainingSession } from '../../../domain/entities/training-session.entity';
import { TrainingSessionOrmEntity } from '../entities/training-session.orm-entity';

export class TrainingSessionMapper {
  static toDomain(orm: TrainingSessionOrmEntity): TrainingSession {
    return TrainingSession.restore({
      id: orm.id,
      organizationId: orm.organizationId ?? null,
      cycleId: orm.cycleId ?? null,
      trackId: orm.trackId ?? null,
      title: orm.title,
      sessionType: orm.sessionType,
      scheduledAt: orm.scheduledAt,
      durationMinutes: orm.durationMinutes ?? null,
      visibility: orm.visibility,
      status: orm.status,
      planNotes: orm.planNotes ?? null,
      coachSummary: orm.coachSummary ?? null,
      createdBy: orm.createdBy,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: TrainingSession): TrainingSessionOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new TrainingSessionOrmEntity();
    orm.id = snap.id;
    orm.organizationId = snap.organizationId;
    orm.cycleId = snap.cycleId;
    orm.trackId = snap.trackId;
    orm.title = snap.title;
    orm.sessionType = snap.sessionType;
    orm.scheduledAt = snap.scheduledAt;
    orm.durationMinutes = snap.durationMinutes;
    orm.visibility = snap.visibility;
    orm.status = snap.status;
    orm.planNotes = snap.planNotes;
    orm.coachSummary = snap.coachSummary;
    orm.createdBy = snap.createdBy;
    orm.createdAt = snap.createdAt;
    orm.updatedAt = snap.updatedAt;
    return orm;
  }
}
