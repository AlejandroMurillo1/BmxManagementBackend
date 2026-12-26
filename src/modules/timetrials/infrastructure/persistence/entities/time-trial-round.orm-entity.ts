import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';
import type { Visibility } from '../../../../../shared/domain/visibility.enum';
import type { RecordedBikeSnapshot } from '../../../domain/value-objects/recorded-bike-snapshot';
import type { SplitEntry } from '../../../domain/value-objects/split-entry';

@Entity({ schema: 'timetrials', name: 'time_trial_rounds' })
export class TimeTrialRoundOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'block_id', type: 'uuid' })
  blockId!: string;

  @Column({ name: 'athlete_id', type: 'uuid' })
  athleteId!: string;

  @Column({ name: 'round_number', type: 'integer' })
  roundNumber!: number;

  @Column({ name: 'time_ms', type: 'integer' })
  timeMs!: number;

  @Column({ name: 'reaction_time_ms', type: 'integer', nullable: true })
  reactionTimeMs!: number | null;

  @Column({ name: 'rest_seconds', type: 'integer', nullable: true })
  restSeconds!: number | null;

  @Column({ name: 'splits', type: 'jsonb', nullable: true })
  splits!: SplitEntry[] | null;

  @Column({ name: 'bike_setup_id', type: 'uuid', nullable: true })
  bikeSetupId!: string | null;

  @Column({ name: 'bike_snapshot', type: 'jsonb' })
  bikeSnapshot!: RecordedBikeSnapshot;

  @Column({ name: 'is_valid', type: 'boolean', default: true })
  isValid!: boolean;

  @Column({ name: 'invalidation_reason', type: 'varchar', length: 255, nullable: true })
  invalidationReason!: string | null;

  @Column({ name: 'visibility', type: 'varchar', length: 12 })
  visibility!: Visibility;

  @Column({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt!: Date;

  @Column({ name: 'recorded_by', type: 'uuid' })
  recordedBy!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
