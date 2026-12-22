import { Column, Entity, PrimaryColumn } from 'typeorm';
import { NumericTransformer } from '../../../../../shared/infrastructure/typeorm/numeric.transformer';
import type { ExtraMetricPrimitive } from '../../../domain/entities/body-measurement.entity';

const numericTransformer = new NumericTransformer();

@Entity({ schema: 'physical', name: 'body_measurements' })
export class BodyMeasurementOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'athlete_id', type: 'uuid' })
  athleteId!: string;

  @Column({
    name: 'weight_kg',
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  weightKg!: number;

  @Column({
    name: 'height_cm',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  heightCm!: number | null;

  @Column({
    name: 'body_fat_pct',
    type: 'numeric',
    precision: 4,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  bodyFatPct!: number | null;

  @Column({ name: 'extra_metrics', type: 'jsonb', nullable: true })
  extraMetrics!: Record<string, ExtraMetricPrimitive> | null;

  @Column({ name: 'recorded_at', type: 'date' })
  recordedAt!: string;

  @Column({ name: 'recorded_by', type: 'uuid' })
  recordedBy!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
