import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { SurfaceType } from '../../../domain/enums/surface-type.enum';

@Entity({ schema: 'timetrials', name: 'tracks' })
export class TrackOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'city', type: 'varchar', length: 100 })
  city!: string;

  @Column({ name: 'length_meters', type: 'integer', nullable: true })
  lengthMeters!: number | null;

  @Column({ name: 'surface_type', type: 'varchar', length: 12, nullable: true })
  surfaceType!: SurfaceType | null;

  @Column({ name: 'is_verified', type: 'boolean', default: false })
  isVerified!: boolean;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string | null;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
