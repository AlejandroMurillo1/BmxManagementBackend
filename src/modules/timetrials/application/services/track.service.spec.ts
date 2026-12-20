import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { SurfaceType } from '../../domain/enums/surface-type.enum';
import type { TrackRepository } from '../../domain/repositories/track.repository.interface';
import { aTrack } from '../../testing/timetrials.fixtures';
import { TrackService } from './track.service';

function setup() {
  const clock = new FixedClock('2026-04-02T10:00:00.000Z');
  const trackRepo: jest.Mocked<TrackRepository> = {
    findById: jest.fn(),
    existsByNameAndCity: jest.fn(),
    list: jest.fn(),
    save: jest.fn(),
  };

  const service = new TrackService(trackRepo, clock);
  return { service, trackRepo, clock };
}

describe('TrackService', () => {
  const actorUserId = '550e8400-e29b-41d4-a716-446655440001';

  it('[TT-TS-01] should create an unverified community track and reject duplicate (name, city) with TRACK_ALREADY_EXISTS', async () => {
    const { service, trackRepo } = setup();
    trackRepo.existsByNameAndCity.mockResolvedValueOnce(false);

    const created = await service.createCommunityTrack(actorUserId, {
      name: '  Pista Envigado  ',
      city: '  Envigado  ',
      lengthMeters: 375,
      surfaceType: SurfaceType.SOILTAC,
    });

    expect(trackRepo.existsByNameAndCity).toHaveBeenCalledWith(
      'Pista Envigado',
      'Envigado',
    );
    expect(trackRepo.save).toHaveBeenCalledTimes(1);
    expect(created.isVerified).toBe(false);
    expect(created.createdBy).toBe(actorUserId);

    trackRepo.existsByNameAndCity.mockResolvedValueOnce(true);
    await expect(
      service.createCommunityTrack(actorUserId, {
        name: 'pista envigado',
        city: 'ENVIGADO',
      }),
    ).rejects.toMatchObject({ code: 'TRACK_ALREADY_EXISTS' });
  });

  it('[TT-TS-02] should list tracks with filters and resolve findTrackSummaryById / doesTrackExist', async () => {
    const { service, trackRepo } = setup();
    const cali = aTrack();
    trackRepo.list.mockResolvedValueOnce([cali]);

    const list = await service.listTracks({ city: 'Cali', verifiedOnly: true });
    expect(trackRepo.list).toHaveBeenCalledWith({ city: 'Cali', verifiedOnly: true });
    expect(list).toHaveLength(1);

    trackRepo.findById.mockResolvedValueOnce(cali);
    const summary = await service.findTrackSummaryById(cali.id);
    expect(summary).toEqual({
      id: cali.id,
      name: cali.name,
      city: cali.city,
      lengthMeters: cali.lengthMeters,
      surfaceType: cali.surfaceType,
      isVerified: cali.isVerified,
    });

    trackRepo.findById.mockResolvedValueOnce(null);
    expect(await service.findTrackSummaryById('missing')).toBeNull();

    trackRepo.findById.mockResolvedValueOnce(cali);
    expect(await service.doesTrackExist(cali.id)).toBe(true);

    trackRepo.findById.mockResolvedValueOnce(null);
    expect(await service.doesTrackExist('missing')).toBe(false);
  });
});
