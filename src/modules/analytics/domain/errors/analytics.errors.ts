import {
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';

export const AnalyticsErrors = {
  invalidDateRange: (message = 'Query parameter "from" cannot be greater than "to"') =>
    new ValidationDomainError('INVALID_DATE_RANGE', message),
  blockNotFound: () =>
    new NotFoundError(
      'BLOCK_NOT_FOUND',
      'Time trial block was not found or contains no visible rounds for this athlete',
    ),
  invalidWindowDays: (message = 'Dashboard window days must be an integer between 7 and 365') =>
    new ValidationDomainError('INVALID_WINDOW_DAYS', message, { field: 'days' }),
  invalidRoundSample: (field: string, message: string) =>
    new ValidationDomainError('INVALID_ROUND_SAMPLE', message, { field }),
  athleteAccessDenied: () =>
    new ForbiddenError(
      'ATHLETE_ACCESS_DENIED',
      'User is not authorized to read analytics for this athlete',
    ),
  insufficientOrgRole: () =>
    new ForbiddenError(
      'INSUFFICIENT_ORG_ROLE',
      'User does not hold the required active role in this organization',
    ),
} as const;
