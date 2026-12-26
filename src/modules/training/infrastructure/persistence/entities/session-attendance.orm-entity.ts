import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { ActualAttendanceStatus } from '../../../domain/enums/actual-attendance-status.enum';
import type { RsvpStatus } from '../../../domain/enums/rsvp-status.enum';

@Entity({ schema: 'training', name: 'session_attendances' })
export class SessionAttendanceOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId!: string;

  @Column({ name: 'athlete_id', type: 'uuid' })
  athleteId!: string;

  @Column({ name: 'rsvp_status', type: 'varchar', length: 10, default: 'PENDING' })
  rsvpStatus!: RsvpStatus;

  @Column({ name: 'rsvp_at', type: 'timestamptz', nullable: true })
  rsvpAt!: Date | null;

  @Column({ name: 'actual_status', type: 'varchar', length: 10, nullable: true })
  actualStatus!: ActualAttendanceStatus | null;

  @Column({ name: 'rpe_fatigue', type: 'integer', nullable: true })
  rpeFatigue!: number | null;

  @Column({ name: 'athlete_notes', type: 'text', nullable: true })
  athleteNotes!: string | null;

  @Column({ name: 'confirmed_by', type: 'uuid', nullable: true })
  confirmedBy!: string | null;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
