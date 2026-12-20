import type { AuthenticatedUser } from '../../../iam';
import type { TrackService } from '../../application/services/track.service';
import type { TrackView } from '../../application/views/track.view';
import { SurfaceType } from '../../domain/enums/surface-type.enum';
import { TrackController } from './track.controller';

describe('TrackController', () => {
  const actor: AuthenticatedUser = {
    userId: '550e8400-e29b-41d4-a716-446655440001',
    email: 'coach@club.co',
    athleteProfileId: null,
  };

  const sampleView: TrackView = {
    id: '20000000-0000-4000-8000-000000000001',
    name: 'Pista Challenger Cali',
    city: 'Cali',
    lengthMeters: 385,
    surfaceType: SurfaceType.SOILTAC,
    isVerified: true,
    createdBy: null,
    createdAt: new Date('2026-04-01T10:00:00.000Z'),
  };

  function setup() {
    const trackService: jest.Mocked<
      Pick<TrackService, 'listTracks' | 'createCommunityTrack'>
    > = {
      listTracks: jest.fn(),
      createCommunityTrack: jest.fn(),
    };
    const controller = new TrackController(trackService as unknown as TrackService);
    return { controller, trackService };
  }

  it('should delegate listTracks and createCommunityTrack mapping TrackView to TrackResponseDto', async () => {
    const { controller, trackService } = setup();
    trackService.listTracks.mockResolvedValueOnce([sampleView]);
    trackService.createCommunityTrack.mockResolvedValueOnce({
      ...sampleView,
      isVerified: false,
      createdBy: actor.userId,
    });

    const listed = await controller.listTracks({ city: 'Cali', verifiedOnly: true });
    expect(trackService.listTracks).toHaveBeenCalledWith({
      city: 'Cali',
      verifiedOnly: true,
    });
    expect(listed[0]?.createdAt).toBe('2026-04-01T10:00:00.000Z');

    trackService.listTracks.mockResolvedValueOnce([]);
    await controller.listTracks({});
    expect(trackService.listTracks).toHaveBeenLastCalledWith({});

    const created = await controller.createCommunityTrack(actor, {
      name: 'Pista Envigado',
      city: 'Envigado',
      lengthMeters: 375,
      surfaceType: SurfaceType.SOILTAC,
    });
    expect(trackService.createCommunityTrack).toHaveBeenCalledWith(
      actor.userId,
      expect.objectContaining({ name: 'Pista Envigado' }),
    );
    expect(created.isVerified).toBe(false);
  });
});
