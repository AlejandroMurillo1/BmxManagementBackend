import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';

export const TrainingErrors = {
  trainingCycleNotFound: () =>
    new NotFoundError('TRAINING_CYCLE_NOT_FOUND', 'Training cycle was not found'),
  referencedCycleNotFound: () =>
    new BusinessRuleViolationError(
      'TRAINING_CYCLE_NOT_FOUND',
      'Referenced training cycle was not found',
      { field: 'cycleId' },
    ),
  trainingSessionNotFound: () =>
    new NotFoundError('TRAINING_SESSION_NOT_FOUND', 'Training session was not found'),
  sessionManagementDenied: () =>
    new ForbiddenError(
      'SESSION_MANAGEMENT_DENIED',
      'User is not authorized to manage this training session or cycle',
    ),
  insufficientOrgRole: () =>
    new ForbiddenError(
      'INSUFFICIENT_ORG_ROLE',
      'User is not an active member of the target organization',
    ),
  notSessionParticipantForbidden: () =>
    new ForbiddenError(
      'NOT_SESSION_PARTICIPANT',
      'User is not an active athlete participant of this organization session',
    ),
  invalidStatusTransition: (from: string, to: string) =>
    new ConflictError(
      'INVALID_STATUS_TRANSITION',
      `Cannot transition training session status from ${from} to ${to}`,
    ),
  sessionNotEditable: (
    message = 'Training session cannot be edited in its current status',
  ) => new ConflictError('SESSION_NOT_EDITABLE', message),
  sessionNotOpenForRsvp: () =>
    new ConflictError(
      'SESSION_NOT_OPEN_FOR_RSVP',
      'RSVP is only allowed while the training session is SCHEDULED',
    ),
  sessionCancelled: () =>
    new ConflictError(
      'SESSION_CANCELLED',
      'Cannot record attendance or fatigue on a CANCELLED training session',
    ),
  autonomousSessionMustBePrivate: () =>
    new BusinessRuleViolationError(
      'AUTONOMOUS_SESSION_MUST_BE_PRIVATE',
      'Autonomous training sessions must have PRIVATE visibility',
    ),
  cycleScopeMismatch: (
    message = 'Training cycle scope does not match training session scope',
  ) => new BusinessRuleViolationError('CYCLE_SCOPE_MISMATCH', message),
  rsvpNotApplicable: () =>
    new BusinessRuleViolationError(
      'RSVP_NOT_APPLICABLE',
      'RSVP is not applicable to autonomous training sessions',
    ),
  attendanceConfirmationNotApplicable: () =>
    new BusinessRuleViolationError(
      'ATTENDANCE_CONFIRMATION_NOT_APPLICABLE',
      'Roll-call attendance confirmation is not applicable to autonomous training sessions',
    ),
  invalidSessionParticipants: (athleteIds: readonly string[]) =>
    new BusinessRuleViolationError(
      'NOT_SESSION_PARTICIPANT',
      'One or more athletes are not eligible participants of this session',
      { athleteIds: [...athleteIds] },
    ),
  attendanceNotPresent: () =>
    new BusinessRuleViolationError(
      'ATTENDANCE_NOT_PRESENT',
      'Fatigue can only be reported when actual attendance status is PRESENT',
    ),
  invalidRpe: (message = 'rpeFatigue must be an integer between 1 and 10') =>
    new ValidationDomainError('INVALID_RPE', message, { field: 'rpeFatigue' }),
  invalidDuration: (message = 'durationMinutes must be a positive integer') =>
    new ValidationDomainError('INVALID_DURATION', message, {
      field: 'durationMinutes',
    }),
  invalidCycleDates: (message = 'endDate must be greater than or equal to startDate') =>
    new ValidationDomainError('INVALID_CYCLE_DATES', message),
  invalidCycle: (field: string, message: string) =>
    new ValidationDomainError('INVALID_CYCLE', message, { field }),
  invalidSession: (field: string, message: string) =>
    new ValidationDomainError('INVALID_SESSION', message, { field }),
  invalidAttendanceNotes: (
    message = 'athleteNotes must be at most 1000 characters',
  ) =>
    new ValidationDomainError('INVALID_ATTENDANCE_NOTES', message, {
      field: 'athleteNotes',
    }),
  invalidDateRange: (message = 'Query parameter "from" cannot be greater than "to"') =>
    new ValidationDomainError('INVALID_DATE_RANGE', message),
} as const;
