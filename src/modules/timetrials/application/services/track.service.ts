import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { Track } from '../../domain/entities/track.entity';
import type { SurfaceType } from '../../domain/enums/surface-type.enum';
import { TimetrialsErrors } from '../../domain/errors/timetrials.errors';
import {
  type ListTracksFilter,
  TRACK_REPOSITORY,
  type TrackRepository,
} from '../../domain/repositories/track.repository.interface';
import type { TrackSummary } from '../timetrials.facade.types';
import type { TrackView } from '../views/track.view';

export interface CreateCommunityTrackServiceInput {
  readonly name: string;
  readonly city: string;
  readonly lengthMeters?: number | null;
  readonly surfaceType?: SurfaceType | null;
}

@Injectable()
export class TrackService {
  constructor(
    @Inject(TRACK_REPOSITORY)
    private readonly trackRepo: TrackRepository,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async createCommunityTrack(
    actorUserId: string,
    input: CreateCommunityTrackServiceInput,
  ): Promise<TrackView> {
    const track = Track.createCommunityTrack(
      {
        name: input.name,
        city: input.city,
        lengthMeters: input.lengthMeters,
        surfaceType: input.surfaceType,
        createdBy: actorUserId,
      },
      this.clock,
    );

    const alreadyExists = await this.trackRepo.existsByNameAndCity(
      track.name,
      track.city,
    );
    if (alreadyExists) {
      throw TimetrialsErrors.trackAlreadyExists();
    }

    await this.trackRepo.save(track);
    return track.toSnapshot();
  }

  async listTracks(filter?: ListTracksFilter): Promise<TrackView[]> {
    const tracks = await this.trackRepo.list(filter);
    return tracks.map((track) => track.toSnapshot());
  }

  async findTrackSummaryById(trackId: string): Promise<TrackSummary | null> {
    const track = await this.trackRepo.findById(trackId);
    if (!track) {
      return null;
    }

    return {
      id: track.id,
      name: track.name,
      city: track.city,
      lengthMeters: track.lengthMeters,
      surfaceType: track.surfaceType,
      isVerified: track.isVerified,
    };
  }

  async doesTrackExist(trackId: string): Promise<boolean> {
    const track = await this.trackRepo.findById(trackId);
    return track !== null;
  }
}
