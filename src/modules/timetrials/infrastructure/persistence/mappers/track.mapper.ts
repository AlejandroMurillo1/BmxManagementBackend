import { Track } from '../../../domain/entities/track.entity';
import { TrackOrmEntity } from '../entities/track.orm-entity';

export const TrackMapper = {
  toDomain(orm: TrackOrmEntity): Track {
    return Track.restore({
      id: orm.id,
      name: orm.name,
      city: orm.city,
      lengthMeters: orm.lengthMeters,
      surfaceType: orm.surfaceType,
      isVerified: orm.isVerified,
      createdBy: orm.createdBy,
      createdAt: orm.createdAt,
    });
  },

  toOrm(domain: Track): TrackOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new TrackOrmEntity();
    orm.id = snap.id;
    orm.name = snap.name;
    orm.city = snap.city;
    orm.lengthMeters = snap.lengthMeters;
    orm.surfaceType = snap.surfaceType;
    orm.isVerified = snap.isVerified;
    orm.createdBy = snap.createdBy;
    orm.createdAt = snap.createdAt;
    return orm;
  },
} as const;
