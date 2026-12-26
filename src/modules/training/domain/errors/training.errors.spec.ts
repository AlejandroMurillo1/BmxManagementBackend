import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';
import { ActualAttendanceStatus } from '../enums/actual-attendance-status.enum';
import { RsvpStatus } from '../enums/rsvp-status.enum';
import { SessionStatus } from '../enums/session-status.enum';
import { SessionType } from '../enums/session-type.enum';
import { TrainingErrors } from './training.errors';

describe('TrainingErrors catalog & domain enums', () => {
  it('[TR-ERR-01] should build every Training domain error with its exact class, code and details', () => {
    const table = [
      [TrainingErrors.trainingCycleNotFound(), NotFoundError, 'TRAINING_CYCLE_NOT_FOUND'],
      [
        TrainingErrors.referencedCycleNotFound(),
        BusinessRuleViolationError,
        'TRAINING_CYCLE_NOT_FOUND',
      ],
      [
        TrainingErrors.trainingSessionNotFound(),
        NotFoundError,
        'TRAINING_SESSION_NOT_FOUND',
      ],
      [
        TrainingErrors.sessionManagementDenied(),
        ForbiddenError,
        'SESSION_MANAGEMENT_DENIED',
      ],
      [TrainingErrors.insufficientOrgRole(), ForbiddenError, 'INSUFFICIENT_ORG_ROLE'],
      [
        TrainingErrors.notSessionParticipantForbidden(),
        ForbiddenError,
        'NOT_SESSION_PARTICIPANT',
      ],
      [
        TrainingErrors.invalidStatusTransition('COMPLETED', 'IN_PROGRESS'),
        ConflictError,
        'INVALID_STATUS_TRANSITION',
      ],
      [TrainingErrors.sessionNotEditable(), ConflictError, 'SESSION_NOT_EDITABLE'],
      [
        TrainingErrors.sessionNotEditable('custom'),
        ConflictError,
        'SESSION_NOT_EDITABLE',
      ],
      [
        TrainingErrors.sessionNotOpenForRsvp(),
        ConflictError,
        'SESSION_NOT_OPEN_FOR_RSVP',
      ],
      [TrainingErrors.sessionCancelled(), ConflictError, 'SESSION_CANCELLED'],
      [
        TrainingErrors.autonomousSessionMustBePrivate(),
        BusinessRuleViolationError,
        'AUTONOMOUS_SESSION_MUST_BE_PRIVATE',
      ],
      [
        TrainingErrors.cycleScopeMismatch(),
        BusinessRuleViolationError,
        'CYCLE_SCOPE_MISMATCH',
      ],
      [
        TrainingErrors.cycleScopeMismatch('mismatch'),
        BusinessRuleViolationError,
        'CYCLE_SCOPE_MISMATCH',
      ],
      [
        TrainingErrors.rsvpNotApplicable(),
        BusinessRuleViolationError,
        'RSVP_NOT_APPLICABLE',
      ],
      [
        TrainingErrors.attendanceConfirmationNotApplicable(),
        BusinessRuleViolationError,
        'ATTENDANCE_CONFIRMATION_NOT_APPLICABLE',
      ],
      [
        TrainingErrors.invalidSessionParticipants(['ath-1', 'ath-2']),
        BusinessRuleViolationError,
        'NOT_SESSION_PARTICIPANT',
      ],
      [
        TrainingErrors.attendanceNotPresent(),
        BusinessRuleViolationError,
        'ATTENDANCE_NOT_PRESENT',
      ],
      [TrainingErrors.invalidRpe(), ValidationDomainError, 'INVALID_RPE'],
      [TrainingErrors.invalidRpe('bad rpe'), ValidationDomainError, 'INVALID_RPE'],
      [TrainingErrors.invalidDuration(), ValidationDomainError, 'INVALID_DURATION'],
      [
        TrainingErrors.invalidDuration('bad duration'),
        ValidationDomainError,
        'INVALID_DURATION',
      ],
      [
        TrainingErrors.invalidCycleDates(),
        ValidationDomainError,
        'INVALID_CYCLE_DATES',
      ],
      [
        TrainingErrors.invalidCycleDates('bad dates'),
        ValidationDomainError,
        'INVALID_CYCLE_DATES',
      ],
      [
        TrainingErrors.invalidCycle('name', 'blank'),
        ValidationDomainError,
        'INVALID_CYCLE',
      ],
      [
        TrainingErrors.invalidSession('title', 'blank'),
        ValidationDomainError,
        'INVALID_SESSION',
      ],
      [
        TrainingErrors.invalidAttendanceNotes(),
        ValidationDomainError,
        'INVALID_ATTENDANCE_NOTES',
      ],
      [
        TrainingErrors.invalidAttendanceNotes('too long'),
        ValidationDomainError,
        'INVALID_ATTENDANCE_NOTES',
      ],
      [
        TrainingErrors.invalidDateRange(),
        ValidationDomainError,
        'INVALID_DATE_RANGE',
      ],
      [
        TrainingErrors.invalidDateRange('from > to'),
        ValidationDomainError,
        'INVALID_DATE_RANGE',
      ],
    ] as const;

    for (const [error, expectedClass, expectedCode] of table) {
      expect(error).toBeInstanceOf(expectedClass);
      expect(error.code).toBe(expectedCode);
    }

    expect(TrainingErrors.referencedCycleNotFound().details).toEqual({
      field: 'cycleId',
    });
    expect(TrainingErrors.invalidSessionParticipants(['a1', 'a2']).details).toEqual({
      athleteIds: ['a1', 'a2'],
    });
    expect(TrainingErrors.invalidCycle('name', 'blank').details).toEqual({
      field: 'name',
    });
    expect(TrainingErrors.invalidSession('title', 'blank').details).toEqual({
      field: 'title',
    });

    expect(Object.values(SessionType)).toEqual([
      'TRACK',
      'GATE_START',
      'SPRINTS',
      'TIME_TRIAL',
      'OTHER',
    ]);
    expect(Object.values(SessionStatus)).toEqual([
      'SCHEDULED',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
    ]);
    expect(Object.values(RsvpStatus)).toEqual(['PENDING', 'GOING', 'NOT_GOING']);
    expect(Object.values(ActualAttendanceStatus)).toEqual([
      'PRESENT',
      'ABSENT',
      'INJURED',
      'EXCUSED',
    ]);
  });
});
