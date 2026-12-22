import { Column, Entity, PrimaryColumn } from 'typeorm';
import { NumericTransformer } from '../../../../../shared/infrastructure/typeorm/numeric.transformer';
import type { MeasurementMethod } from '../../../domain/enums/measurement-method.enum';

const numericTransformer = new NumericTransformer();

@Entity({ schema: 'physical', name: 'one_rm_records' })
export class OneRmRecordOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'athlete_id', type: 'uuid' })
  athleteId!: string;

  @Column({ name: 'exercise_id', type: 'uuid' })
  exerciseId!: string;

  @Column({
    name: 'weight_kg',
    type: 'numeric',
    precision: 6,
    scale: 2,
    transformer: numericTransformer,
  })
  weightKg!: number;

  @Column({ name: 'measurement_method', type: 'varchar', length: 16 })
  measurementMethod!: MeasurementMethod;

  @Column({ name: 'is_verified', type: 'boolean', default: false })
  isVerified!: boolean;

  @Column({ name: 'recorded_at', type: 'date' })
  recordedAt!: string;

  @Column({ name: 'recorded_by', type: 'uuid' })
  recordedBy!: string;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
