import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { Visibility } from '../../../../../shared/domain/visibility.enum';
import type { SessionStatus } from '../../../domain/enums/session-status.enum';
import type { SessionType } from '../../../domain/enums/session-type.enum';

@Entity({ schema: 'training', name: 'training_sessions' })
export class TrainingSessionOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId!: string | null;

  @Column({ name: 'cycle_id', type: 'uuid', nullable: true })
  cycleId!: string | null;

  @Column({ name: 'track_id', type: 'uuid', nullable: true })
  trackId!: string | null;

  @Column({ name: 'title', type: 'varchar', length: 150 })
  title!: string;

  @Column({ name: 'session_type', type: 'varchar', length: 12 })
  sessionType!: SessionType;

  @Column({ name: 'scheduled_at', type: 'timestamptz' })
  scheduledAt!: Date;

  @Column({ name: 'duration_minutes', type: 'integer', nullable: true })
  durationMinutes!: number | null;

  @Column({ name: 'visibility', type: 'varchar', length: 12 })
  visibility!: Visibility;

  @Column({ name: 'status', type: 'varchar', length: 12, default: 'SCHEDULED' })
  status!: SessionStatus;

  @Column({ name: 'plan_notes', type: 'text', nullable: true })
  planNotes!: string | null;

  @Column({ name: 'coach_summary', type: 'text', nullable: true })
  coachSummary!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
