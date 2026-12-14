import { Visibility } from '../../../shared/domain/visibility.enum';
import {
  SessionAttendance,
  type SessionAttendanceProps,
} from '../domain/entities/session-attendance.entity';
import {
  TrainingCycle,
  type TrainingCycleProps,
} from '../domain/entities/training-cycle.entity';
import {
  TrainingSession,
  type TrainingSessionProps,
} from '../domain/entities/training-session.entity';
import { RsvpStatus } from '../domain/enums/rsvp-status.enum';
import { SessionStatus } from '../domain/enums/session-status.enum';
import { SessionType } from '../domain/enums/session-type.enum';

const DEFAULT_CREATED_AT = new Date('2026-03-01T10:00:00.000Z');
const DEFAULT_SCHEDULED_AT = new Date('2026-03-10T15:00:00.000Z');

export function aTrainingCycle(
  overrides: Partial<TrainingCycleProps> = {},
): TrainingCycle {
  return TrainingCycle.restore({
    id: '31000000-0000-4000-8000-000000000001',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    name: 'Macrociclo Copa Nacional',
    startDate: '2026-03-01',
    endDate: '2026-06-30',
    notes: 'Foco en salida y primera recta',
    createdBy: '550e8400-e29b-41d4-a716-446655440001',
    createdAt: DEFAULT_CREATED_AT,
    ...overrides,
  });
}

export function aTrainingSession(
  overrides: Partial<TrainingSessionProps> = {},
): TrainingSession {
  return TrainingSession.restore({
    id: '32000000-0000-4000-8000-000000000001',
    organizationId: '550e8400-e29b-41d4-a716-446655440021',
    cycleId: '31000000-0000-4000-8000-000000000001',
    trackId: null,
    title: 'Sesión Partidor Club',
    sessionType: SessionType.GATE_START,
    scheduledAt: DEFAULT_SCHEDULED_AT,
    durationMinutes: 60,
    visibility: Visibility.ORGANIZATION,
    status: SessionStatus.SCHEDULED,
    planNotes: '6 series de 3 salidas',
    coachSummary: null,
    createdBy: '550e8400-e29b-41d4-a716-446655440001',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_CREATED_AT,
    ...overrides,
  });
}

export function anAutonomousSession(
  overrides: Partial<TrainingSessionProps> = {},
): TrainingSession {
  return aTrainingSession({
    id: '32000000-0000-4000-8000-000000000002',
    organizationId: null,
    cycleId: null,
    title: 'Sprints Autónomos',
    sessionType: SessionType.SPRINTS,
    durationMinutes: 45,
    visibility: Visibility.PRIVATE,
    ...overrides,
  });
}

export function aSessionAttendance(
  overrides: Partial<SessionAttendanceProps> = {},
): SessionAttendance {
  return SessionAttendance.restore({
    id: '33000000-0000-4000-8000-000000000001',
    sessionId: '32000000-0000-4000-8000-000000000001',
    athleteId: '550e8400-e29b-41d4-a716-446655440011',
    rsvpStatus: RsvpStatus.PENDING,
    rsvpAt: null,
    actualStatus: null,
    rpeFatigue: null,
    athleteNotes: null,
    confirmedBy: null,
    updatedAt: DEFAULT_CREATED_AT,
    ...overrides,
  });
}
