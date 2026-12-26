import { Column, Entity, PrimaryColumn } from 'typeorm';
import { NumericTransformer } from '../../../../../shared/infrastructure/typeorm/numeric.transformer';
import type { WheelClass } from '../../../domain/enums/wheel-class.enum';

const numericTransformer = new NumericTransformer();

@Entity({ schema: 'equipment', name: 'bike_setups' })
export class BikeSetupOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'athlete_id', type: 'uuid' })
  athleteId!: string;

  @Column({ name: 'name', type: 'varchar', length: 80 })
  name!: string;

  @Column({ name: 'wheel_class', type: 'varchar', length: 12 })
  wheelClass!: WheelClass;

  @Column({ name: 'frame', type: 'varchar', length: 80, nullable: true })
  frame!: string | null;

  @Column({ name: 'frame_size', type: 'varchar', length: 20, nullable: true })
  frameSize!: string | null;

  @Column({ name: 'handlebar', type: 'varchar', length: 80, nullable: true })
  handlebar!: string | null;

  @Column({
    name: 'handlebar_rise_in',
    type: 'numeric',
    precision: 4,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  handlebarRiseIn!: number | null;

  @Column({
    name: 'crank_length_mm',
    type: 'numeric',
    precision: 5,
    scale: 1,
    transformer: numericTransformer,
  })
  crankLengthMm!: number;

  @Column({ name: 'chainring_teeth', type: 'integer' })
  chainringTeeth!: number;

  @Column({ name: 'rear_cog_teeth', type: 'integer' })
  rearCogTeeth!: number;

  @Column({ name: 'rear_tire_id', type: 'uuid' })
  rearTireId!: string;

  @Column({ name: 'front_tire_id', type: 'uuid', nullable: true })
  frontTireId!: string | null;

  @Column({
    name: 'default_psi_front',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  defaultPsiFront!: number | null;

  @Column({
    name: 'default_psi_rear',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  defaultPsiRear!: number | null;

  @Column({ name: 'is_primary', type: 'boolean', default: false })
  isPrimary!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
