import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { ExerciseCategory } from '../../../domain/enums/exercise-category.enum';

@Entity({ schema: 'physical', name: 'exercises' })
export class ExerciseOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId!: string | null;

  @Column({ name: 'name', type: 'varchar', length: 80 })
  name!: string;

  @Column({ name: 'category', type: 'varchar', length: 16 })
  category!: ExerciseCategory;

  @Column({ name: 'is_system_default', type: 'boolean', default: false })
  isSystemDefault!: boolean;
}
