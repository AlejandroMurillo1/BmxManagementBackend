import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';

export const PhysicalErrors = {
  exerciseNotFound: () =>
    new NotFoundError('EXERCISE_NOT_FOUND', 'Exercise was not found'),
  referencedExerciseNotFound: () =>
    new BusinessRuleViolationError(
      'EXERCISE_NOT_FOUND',
      'Referenced exercise does not exist or is not accessible in this scope',
      { field: 'exerciseId' },
    ),
  oneRmNotFound: () =>
    new NotFoundError('ONE_RM_NOT_FOUND', '1RM strength record was not found'),
  bodyMeasurementNotFound: () =>
    new NotFoundError('BODY_MEASUREMENT_NOT_FOUND', 'Body measurement was not found'),
  exerciseAlreadyExists: () =>
    new ConflictError(
      'EXERCISE_ALREADY_EXISTS',
      'An exercise with the same name already exists in this scope',
    ),
  insufficientOrgRole: () =>
    new ForbiddenError(
      'INSUFFICIENT_ORG_ROLE',
      'User is not an active member of the target organization',
    ),
  athleteAccessDenied: () =>
    new ForbiddenError(
      'ATHLETE_ACCESS_DENIED',
      'User is not authorized to access physical records for this athlete',
    ),
  invalidExercise: (field: string, message: string) =>
    new ValidationDomainError('INVALID_EXERCISE', message, { field }),
  invalidWeight: (field: string, message: string) =>
    new ValidationDomainError('INVALID_WEIGHT', message, { field }),
  invalidMeasurement: (field: string, message: string) =>
    new ValidationDomainError('INVALID_MEASUREMENT', message, { field }),
  invalidRecordedDate: (
    message = 'recordedAt must be a valid YYYY-MM-DD calendar date between 2000-01-01 and today',
  ) => new ValidationDomainError('INVALID_RECORDED_DATE', message, { field: 'recordedAt' }),
  invalidExtraMetrics: (
    message = 'extraMetrics must be a plain object with at most 20 primitive entries',
  ) =>
    new ValidationDomainError('INVALID_EXTRA_METRICS', message, {
      field: 'extraMetrics',
    }),
  invalidDateRange: (message = 'Query parameter "from" cannot be greater than "to"') =>
    new ValidationDomainError('INVALID_DATE_RANGE', message),
} as const;
