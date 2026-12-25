import {
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';
import { AnalyticsErrors } from './analytics.errors';

describe('AnalyticsErrors', () => {
  it('should construct stable DomainError subclasses with deterministic error codes', () => {
    const dateRangeErr = AnalyticsErrors.invalidDateRange();
    expect(dateRangeErr).toBeInstanceOf(ValidationDomainError);
    expect(dateRangeErr.code).toBe('INVALID_DATE_RANGE');

    const customDateRangeErr = AnalyticsErrors.invalidDateRange('Custom date error');
    expect(customDateRangeErr.message).toBe('Custom date error');

    const blockErr = AnalyticsErrors.blockNotFound();
    expect(blockErr).toBeInstanceOf(NotFoundError);
    expect(blockErr.code).toBe('BLOCK_NOT_FOUND');

    const windowErr = AnalyticsErrors.invalidWindowDays();
    expect(windowErr).toBeInstanceOf(ValidationDomainError);
    expect(windowErr.code).toBe('INVALID_WINDOW_DAYS');

    const customWindowErr = AnalyticsErrors.invalidWindowDays('days must be 7..365');
    expect(customWindowErr.message).toBe('days must be 7..365');

    const sampleErr = AnalyticsErrors.invalidRoundSample('timeMs', 'timeMs must be > 0');
    expect(sampleErr).toBeInstanceOf(ValidationDomainError);
    expect(sampleErr.code).toBe('INVALID_ROUND_SAMPLE');
    expect(sampleErr.details).toEqual({ field: 'timeMs' });

    const accessErr = AnalyticsErrors.athleteAccessDenied();
    expect(accessErr).toBeInstanceOf(ForbiddenError);
    expect(accessErr.code).toBe('ATHLETE_ACCESS_DENIED');

    const orgRoleErr = AnalyticsErrors.insufficientOrgRole();
    expect(orgRoleErr).toBeInstanceOf(ForbiddenError);
    expect(orgRoleErr.code).toBe('INSUFFICIENT_ORG_ROLE');
  });
});
