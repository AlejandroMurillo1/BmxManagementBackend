import { ApiProperty } from '@nestjs/swagger';
import type { Paginated } from '../../../../shared/application/paginated';
import type { OneRmView } from '../../application/views/one-rm.view';
import { MeasurementMethod } from '../../domain/enums/measurement-method.enum';

export class OneRmResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  athleteId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  exerciseId!: string;

  @ApiProperty({ type: String })
  exerciseName!: string;

  @ApiProperty({ type: Number })
  weightKg!: number;

  @ApiProperty({ type: Number, nullable: true })
  relativeStrengthRatio!: number | null;

  @ApiProperty({ enum: MeasurementMethod })
  measurementMethod!: MeasurementMethod;

  @ApiProperty({ type: Boolean })
  isVerified!: boolean;

  @ApiProperty({ type: String, format: 'date' })
  recordedAt!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  recordedBy!: string;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  static from(view: OneRmView): OneRmResponseDto {
    const dto = new OneRmResponseDto();
    dto.id = view.id;
    dto.athleteId = view.athleteId;
    dto.exerciseId = view.exerciseId;
    dto.exerciseName = view.exerciseName;
    dto.weightKg = view.weightKg;
    dto.relativeStrengthRatio = view.relativeStrengthRatio;
    dto.measurementMethod = view.measurementMethod;
    dto.isVerified = view.isVerified;
    dto.recordedAt = view.recordedAt;
    dto.recordedBy = view.recordedBy;
    dto.notes = view.notes;
    dto.createdAt = view.createdAt.toISOString();
    return dto;
  }
}

export class PaginatedOneRmsResponseDto {
  @ApiProperty({ type: [OneRmResponseDto] })
  items!: OneRmResponseDto[];

  @ApiProperty({ type: Number })
  total!: number;

  @ApiProperty({ type: Number })
  limit!: number;

  @ApiProperty({ type: Number })
  offset!: number;

  static from(page: Paginated<OneRmView>): PaginatedOneRmsResponseDto {
    const dto = new PaginatedOneRmsResponseDto();
    dto.items = page.items.map((item) => OneRmResponseDto.from(item));
    dto.total = page.total;
    dto.limit = page.limit;
    dto.offset = page.offset;
    return dto;
  }
}
