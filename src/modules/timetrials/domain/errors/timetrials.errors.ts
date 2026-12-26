import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';

export const TimetrialsErrors = {
  trackNotFound: () =>
    new NotFoundError('TRACK_NOT_FOUND', 'BMX track was not found'),
  testTypeNotFound: () =>
    new NotFoundError('TEST_TYPE_NOT_FOUND', 'Test type was not found'),
  referencedTestTypeNotFound: () =>
    new BusinessRuleViolationError(
      'TEST_TYPE_NOT_FOUND',
      'Referenced test type does not exist or is not accessible in this session scope',
      { field: 'testTypeId' },
    ),
  trainingSessionNotFound: () =>
    new NotFoundError('TRAINING_SESSION_NOT_FOUND', 'Training session was not found'),
  timeTrialBlockNotFound: () =>
    new NotFoundError('TIME_TRIAL_BLOCK_NOT_FOUND', 'Time trial block was not found'),
  timeTrialRoundNotFound: () =>
    new NotFoundError('TIME_TRIAL_ROUND_NOT_FOUND', 'Time trial round was not found'),
  trackAlreadyExists: () =>
    new ConflictError(
      'TRACK_ALREADY_EXISTS',
      'A BMX track with the same name and city already exists',
    ),
  testTypeAlreadyExists: () =>
    new ConflictError(
      'TEST_TYPE_ALREADY_EXISTS',
      'A test type with the same name already exists in this scope',
    ),
  roundAlreadyInvalidated: () =>
    new ConflictError(
      'ROUND_ALREADY_INVALIDATED',
      'Time trial round has already been invalidated',
    ),
  duplicateRoundNumber: (roundNumber: number) =>
    new ConflictError(
      'DUPLICATE_ROUND_NUMBER',
      `Round number ${roundNumber} is already recorded for this athlete in the target block`,
      { field: 'roundNumber', roundNumber },
    ),
  sessionCancelled: () =>
    new ConflictError(
      'SESSION_CANCELLED',
      'Cannot record time trials on a CANCELLED training session',
    ),
  insufficientOrgRole: () =>
    new ForbiddenError(
      'INSUFFICIENT_ORG_ROLE',
      'User is not an active member of the target organization',
    ),
  sessionWriteDenied: () =>
    new ForbiddenError(
      'SESSION_WRITE_DENIED',
      'User is not authorized to record time trial blocks or rounds in this session',
    ),
  athleteRecordDenied: () =>
    new ForbiddenError(
      'ATHLETE_RECORD_DENIED',
      'User is not authorized to record time trial rounds for this athlete',
    ),
  roundInvalidationDenied: () =>
    new ForbiddenError(
      'ROUND_INVALIDATION_DENIED',
      'User is not authorized to invalidate this time trial round',
    ),
  autonomousRoundMustBePrivate: () =>
    new BusinessRuleViolationError(
      'AUTONOMOUS_ROUND_MUST_BE_PRIVATE',
      'Rounds recorded in an autonomous training session must have PRIVATE visibility',
    ),
  invalidTrack: (field: string, message: string) =>
    new ValidationDomainError('INVALID_TRACK', message, { field }),
  invalidTestType: (field: string, message: string) =>
    new ValidationDomainError('INVALID_TEST_TYPE', message, { field }),
  invalidTimeTrialBlock: (field: string, message: string) =>
    new ValidationDomainError('INVALID_TIME_TRIAL_BLOCK', message, { field }),
  invalidTimeMs: (
    message = 'timeMs must be a positive integer representing milliseconds',
  ) => new ValidationDomainError('INVALID_TIME_MS', message, { field: 'timeMs' }),
  invalidSplits: (
    message = 'splits must contain 1..10 strictly increasing positive integer timeMs entries <= round timeMs',
  ) => new ValidationDomainError('INVALID_SPLITS', message, { field: 'splits' }),
  invalidRound: (field: string, message: string) =>
    new ValidationDomainError('INVALID_ROUND', message, { field }),
  invalidInvalidationReason: (
    message = 'invalidationReason must be between 1 and 255 non-blank characters',
  ) =>
    new ValidationDomainError('INVALID_INVALIDATION_REASON', message, {
      field: 'invalidationReason',
    }),
  invalidDateRange: (message = 'Query parameter "from" cannot be greater than "to"') =>
    new ValidationDomainError('INVALID_DATE_RANGE', message),
} as const;
