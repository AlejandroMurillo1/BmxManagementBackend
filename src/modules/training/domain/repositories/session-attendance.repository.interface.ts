import type { SessionAttendance } from '../entities/session-attendance.entity';

export const SESSION_ATTENDANCE_REPOSITORY = Symbol('SESSION_ATTENDANCE_REPOSITORY');

export interface SessionAttendanceRepository {
  findBySessionAndAthlete(
    sessionId: string,
    athleteId: string,
  ): Promise<SessionAttendance | null>;
  listBySession(sessionId: string): Promise<SessionAttendance[]>;
  save(attendance: SessionAttendance): Promise<void>;
  saveMany(attendances: readonly SessionAttendance[]): Promise<void>;
}
