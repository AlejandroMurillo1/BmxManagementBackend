import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { TimingMethod } from '../../../domain/enums/timing-method.enum';
import type { TrackCondition } from '../../../domain/enums/track-condition.enum';
import type { WindCondition } from '../../../domain/enums/wind-condition.enum';

@Entity({ schema: 'timetrials', name: 'time_trial_blocks' })
export class TimeTrialBlockOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId!: string;

  @Column({ name: 'test_type_id', type: 'uuid' })
  testTypeId!: string;

  @Column({ name: 'track_condition', type: 'varchar', length: 10 })
  trackCondition!: TrackCondition;

  @Column({ name: 'wind_condition', type: 'varchar', length: 12, nullable: true })
  windCondition!: WindCondition | null;

  @Column({ name: 'timing_method', type: 'varchar', length: 20 })
  timingMethod!: TimingMethod;

  @Column({ name: 'has_rivals', type: 'boolean', default: false })
  hasRivals!: boolean;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
