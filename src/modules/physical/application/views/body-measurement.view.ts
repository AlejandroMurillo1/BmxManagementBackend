import type { ExtraMetricsMap } from '../../domain/entities/body-measurement.entity';

export interface BodyMeasurementView {
  readonly id: string;
  readonly athleteId: string;
  readonly weightKg: number;
  readonly heightCm: number | null;
  readonly bodyFatPct: number | null;
  readonly extraMetrics: ExtraMetricsMap | null;
  readonly recordedAt: string;
  readonly recordedBy: string;
  readonly createdAt: Date;
}
