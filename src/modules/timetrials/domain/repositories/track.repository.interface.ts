import type { Track } from '../entities/track.entity';

export const TRACK_REPOSITORY = Symbol('TRACK_REPOSITORY');

export interface ListTracksFilter {
  readonly city?: string;
  readonly verifiedOnly?: boolean;
}

export interface TrackRepository {
  findById(id: string): Promise<Track | null>;
  existsByNameAndCity(name: string, city: string): Promise<boolean>;
  list(filter?: ListTracksFilter): Promise<Track[]>;
  save(track: Track): Promise<void>;
}
