import type { AthleteReadScope } from '../../../iam';
import { AnalyticsErrors } from '../../domain/errors/analytics.errors';
import type { AnalyticsVisibilityScopeFilter } from '../../domain/repositories/analytics-query.repository.interface';

export function toAnalyticsVisibilityScope(
  readScope: AthleteReadScope,
): AnalyticsVisibilityScopeFilter {
  if (readScope.kind === 'NONE') {
    throw AnalyticsErrors.athleteAccessDenied();
  }

  if (readScope.kind === 'OWNER') {
    return {
      includePrivate: true,
      allOrigins: true,
      originOrganizationIds: [],
    };
  }

  return {
    includePrivate: false,
    allOrigins: readScope.allOrigins,
    originOrganizationIds: readScope.originOrganizationIds,
  };
}
