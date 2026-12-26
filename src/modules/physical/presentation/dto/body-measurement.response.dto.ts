import { ApiProperty } from '@nestjs/swagger';
import type { Paginated } from '../../../../shared/application/paginated';
import type { BodyMeasurementView } from '../../application/views/body-measurement.view';
import type { ExtraMetricsMap } from '../../domain/entities/body-measurement.entity';

export class BodyMeasurementResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  athleteId!: string;

  @ApiProperty({ type: Number })
  weightKg!: number;

  @ApiProperty({ type: Number, nullable: true })
  heightCm!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  bodyFatPct!: number | null;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  extraMetrics!: ExtraMetricsMap | null;

  @ApiProperty({ type: String, format: 'date' })
  recordedAt!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  recordedBy!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  static from(view: BodyMeasurementView): BodyMeasurementResponseDto {
    const dto = new BodyMeasurementResponseDto();
    dto.id = view.id;
    dto.athleteId = view.athleteId;
    dto.weightKg = view.weightKg;
    dto.heightCm = view.heightCm;
    dto.bodyFatPct = view.bodyFatPct;
    dto.extraMetrics = view.extraMetrics;
    dto.recordedAt = view.recordedAt;
    dto.recordedBy = view.recordedBy;
    dto.createdAt = view.createdAt.toISOString();
    return dto;
  }
}

export class PaginatedBodyMeasurementsResponseDto {
  @ApiProperty({ type: [BodyMeasurementResponseDto] })
  items!: BodyMeasurementResponseDto[];

  @ApiProperty({ type: Number })
  total!: number;

  @ApiProperty({ type: Number })
  limit!: number;

  @ApiProperty({ type: Number })
  offset!: number;

  static from(
    page: Paginated<BodyMeasurementView>,
  ): PaginatedBodyMeasurementsResponseDto {
    const dto = new PaginatedBodyMeasurementsResponseDto();
    dto.items = page.items.map((item) => BodyMeasurementResponseDto.from(item));
    dto.total = page.total;
    dto.limit = page.limit;
    dto.offset = page.offset;
    return dto;
  }
}
