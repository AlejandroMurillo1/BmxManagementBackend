import { ApiProperty } from '@nestjs/swagger';
import type { TrackView } from '../../application/views/track.view';
import { SurfaceType } from '../../domain/enums/surface-type.enum';

export class TrackResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty({ type: Number, nullable: true })
  lengthMeters!: number | null;

  @ApiProperty({ enum: SurfaceType, nullable: true })
  surfaceType!: SurfaceType | null;

  @ApiProperty({ type: Boolean })
  isVerified!: boolean;

  @ApiProperty({ type: String, nullable: true })
  createdBy!: string | null;

  @ApiProperty()
  createdAt!: string;

  static from(view: TrackView): TrackResponseDto {
    const dto = new TrackResponseDto();
    dto.id = view.id;
    dto.name = view.name;
    dto.city = view.city;
    dto.lengthMeters = view.lengthMeters;
    dto.surfaceType = view.surfaceType;
    dto.isVerified = view.isVerified;
    dto.createdBy = view.createdBy;
    dto.createdAt = view.createdAt.toISOString();
    return dto;
  }
}
