import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { TestTypeCategory } from '../../../domain/enums/test-type-category.enum';

@Entity({ schema: 'timetrials', name: 'test_types' })
export class TestTypeOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId!: string | null;

  @Column({ name: 'name', type: 'varchar', length: 80 })
  name!: string;

  @Column({ name: 'category', type: 'varchar', length: 16 })
  category!: TestTypeCategory;

  @Column({ name: 'distance_meters', type: 'integer', nullable: true })
  distanceMeters!: number | null;

  @Column({ name: 'is_system_default', type: 'boolean', default: false })
  isSystemDefault!: boolean;
}
