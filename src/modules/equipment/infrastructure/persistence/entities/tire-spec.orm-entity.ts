import { Column, Entity, PrimaryColumn } from 'typeorm';
import { NumericTransformer } from '../../../../../shared/infrastructure/typeorm/numeric.transformer';

const numericTransformer = new NumericTransformer();

@Entity({ schema: 'equipment', name: 'tire_specs' })
export class TireSpecOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'brand', type: 'varchar', length: 60 })
  brand!: string;

  @Column({ name: 'model', type: 'varchar', length: 80 })
  model!: string;

  @Column({ name: 'size_label', type: 'varchar', length: 20 })
  sizeLabel!: string;

  @Column({
    name: 'effective_circumference_mm',
    type: 'numeric',
    precision: 7,
    scale: 2,
    transformer: numericTransformer,
  })
  effectiveCircumferenceMm!: number;

  @Column({
    name: 'effective_diameter_in',
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  effectiveDiameterIn!: number;

  @Column({ name: 'is_system_default', type: 'boolean', default: false })
  isSystemDefault!: boolean;
}
