import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { SurfaceType } from '../enums/surface-type.enum';
import { Track } from './track.entity';

describe('Track entity', () => {
  const clock = new FixedClock('2026-04-01T10:00:00.000Z');
  const creatorId = '550e8400-e29b-41d4-a716-446655440001';

  it('[TT-TRK-01] should create an unverified community track trimming name and city and preserving optional lengthMeters and surfaceType', () => {
    const track = Track.createCommunityTrack(
      {
        name: '  Pista Municipal Envigado  ',
        city: '  Envigado  ',
        lengthMeters: 380,
        surfaceType: SurfaceType.SOILTAC,
        createdBy: creatorId,
      },
      clock,
    );

    expect(track.id).toBeDefined();
    expect(track.name).toBe('Pista Municipal Envigado');
    expect(track.city).toBe('Envigado');
    expect(track.lengthMeters).toBe(380);
    expect(track.surfaceType).toBe(SurfaceType.SOILTAC);
    expect(track.isVerified).toBe(false);
    expect(track.createdBy).toBe(creatorId);
    expect(track.createdAt.toISOString()).toBe('2026-04-01T10:00:00.000Z');
    expect(Track.restore(track.toSnapshot()).toSnapshot()).toEqual(track.toSnapshot());

    const minimalTrack = Track.createCommunityTrack(
      {
        name: 'BM',
        city: 'CA',
        createdBy: creatorId,
      },
      clock,
    );
    expect(minimalTrack.lengthMeters).toBeNull();
    expect(minimalTrack.surfaceType).toBeNull();
  });

  it('[TT-TRK-02] should reject name/city < 2 chars or > max length, non-integer or out-of-range lengthMeters (49, 1001), or blank createdBy', () => {
    expect(() =>
      Track.createCommunityTrack({ name: 'A', city: 'Cali', createdBy: creatorId }, clock),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TRACK' }));

    expect(() =>
      Track.createCommunityTrack(
        { name: 'x'.repeat(121), city: 'Cali', createdBy: creatorId },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TRACK' }));

    expect(() =>
      Track.createCommunityTrack({ name: 'Pista Sur', city: 'C', createdBy: creatorId }, clock),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TRACK' }));

    expect(() =>
      Track.createCommunityTrack(
        { name: 'Pista Sur', city: 'x'.repeat(101), createdBy: creatorId },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TRACK' }));

    for (const badLength of [49, 1001, 350.5, Number.NaN]) {
      expect(() =>
        Track.createCommunityTrack(
          {
            name: 'Pista Sur',
            city: 'Cali',
            lengthMeters: badLength,
            createdBy: creatorId,
          },
          clock,
        ),
      ).toThrow(expect.objectContaining({ code: 'INVALID_TRACK' }));
    }

    expect(() =>
      Track.createCommunityTrack(
        { name: 'Pista Sur', city: 'Cali', createdBy: '   ' },
        clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_TRACK' }));
  });
});
