import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import type { SurfaceType } from '../enums/surface-type.enum';
import { TimetrialsErrors } from '../errors/timetrials.errors';

const MIN_TEXT_LENGTH = 2;
const MAX_TRACK_NAME_LENGTH = 120;
const MAX_CITY_LENGTH = 100;
const MIN_TRACK_LENGTH_METERS = 50;
const MAX_TRACK_LENGTH_METERS = 1000;

export interface TrackProps {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly lengthMeters: number | null;
  readonly surfaceType: SurfaceType | null;
  readonly isVerified: boolean;
  readonly createdBy: string | null;
  readonly createdAt: Date;
}

export interface CreateCommunityTrackInput {
  readonly name: string;
  readonly city: string;
  readonly lengthMeters?: number | null;
  readonly surfaceType?: SurfaceType | null;
  readonly createdBy: string;
}

export class Track {
  private constructor(private readonly props: TrackProps) {}

  static createCommunityTrack(input: CreateCommunityTrackInput, clock: Clock): Track {
    const validName = Track.validateBoundedText('name', input.name, MAX_TRACK_NAME_LENGTH);
    const validCity = Track.validateBoundedText('city', input.city, MAX_CITY_LENGTH);
    const validCreatedBy = Track.requireNonBlank('createdBy', input.createdBy);
    const validLength = Track.validateLengthMeters(input.lengthMeters ?? null);

    return new Track({
      id: randomUUID(),
      name: validName,
      city: validCity,
      lengthMeters: validLength,
      surfaceType: input.surfaceType ?? null,
      isVerified: false,
      createdBy: validCreatedBy,
      createdAt: new Date(clock.now().getTime()),
    });
  }

  static restore(props: TrackProps): Track {
    return new Track({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get city(): string {
    return this.props.city;
  }

  get lengthMeters(): number | null {
    return this.props.lengthMeters;
  }

  get surfaceType(): SurfaceType | null {
    return this.props.surfaceType;
  }

  get isVerified(): boolean {
    return this.props.isVerified;
  }

  get createdBy(): string | null {
    return this.props.createdBy;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  toSnapshot(): TrackProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
    };
  }

  private static validateBoundedText(
    field: string,
    value: string,
    maxLength: number,
  ): string {
    const trimmed = value.trim();
    if (trimmed.length < MIN_TEXT_LENGTH || trimmed.length > maxLength) {
      throw TimetrialsErrors.invalidTrack(
        field,
        `${field} must be between ${MIN_TEXT_LENGTH} and ${maxLength} non-blank characters`,
      );
    }
    return trimmed;
  }

  private static requireNonBlank(field: string, value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw TimetrialsErrors.invalidTrack(field, `${field} cannot be blank`);
    }
    return trimmed;
  }

  private static validateLengthMeters(lengthMeters: number | null): number | null {
    if (lengthMeters === null) {
      return null;
    }
    if (
      !Number.isFinite(lengthMeters) ||
      !Number.isInteger(lengthMeters) ||
      lengthMeters < MIN_TRACK_LENGTH_METERS ||
      lengthMeters > MAX_TRACK_LENGTH_METERS
    ) {
      throw TimetrialsErrors.invalidTrack(
        'lengthMeters',
        `lengthMeters must be an integer between ${MIN_TRACK_LENGTH_METERS} and ${MAX_TRACK_LENGTH_METERS}`,
      );
    }
    return lengthMeters;
  }
}
