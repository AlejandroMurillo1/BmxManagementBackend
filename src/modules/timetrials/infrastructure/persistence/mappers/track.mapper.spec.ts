import { SurfaceType } from '../../../domain/enums/surface-type.enum';
import { aTrack } from '../../../testing/timetrials.fixtures';
import { TrackMapper } from './track.mapper';

describe('TrackMapper', () => {
  it('should round-trip Track with full and nullable properties', () => {
    const fullTrack = aTrack({
      lengthMeters: 385,
      surfaceType: SurfaceType.SOILTAC,
      createdBy: '550e8400-e29b-41d4-a716-446655440001',
    });
    const orm = TrackMapper.toOrm(fullTrack);
    expect(orm.lengthMeters).toBe(385);
    expect(TrackMapper.toDomain(orm).toSnapshot()).toEqual(fullTrack.toSnapshot());

    const seededNulls = aTrack({
      lengthMeters: null,
      surfaceType: null,
      createdBy: null,
    });
    expect(TrackMapper.toDomain(TrackMapper.toOrm(seededNulls)).toSnapshot()).toEqual(
      seededNulls.toSnapshot(),
    );
  });
});
