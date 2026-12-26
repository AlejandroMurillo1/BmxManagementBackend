import { Inject, Injectable } from '@nestjs/common';
import type { Paginated } from '../../../../shared/application/paginated';
import type { Gender, OrganizationAccess } from '../../../iam';
import type { TimingMethod } from '../../../timetrials';
import { AnalyticsErrors } from '../../domain/errors/analytics.errors';
import {
  ANALYTICS_QUERY_REPOSITORY,
  type AnalyticsQueryRepository,
} from '../../domain/repositories/analytics-query.repository.interface';
import type { LeaderboardEntryView } from '../views/leaderboard-entry.view';

const DEFAULT_LEADERBOARD_LIMIT = 50;

export interface OrganizationLeaderboardServiceQuery {
  readonly trackId: string;
  readonly testTypeId: string;
  readonly gender?: Gender;
  readonly category?: string;
  readonly timingMethod?: TimingMethod;
  readonly from?: Date;
  readonly to?: Date;
  readonly limit?: number;
  readonly offset?: number;
}

@Injectable()
export class LeaderboardService {
  constructor(
    @Inject(ANALYTICS_QUERY_REPOSITORY)
    private readonly queryRepo: AnalyticsQueryRepository,
  ) {}

  async getOrganizationLeaderboard(
    orgAccess: OrganizationAccess,
    query: OrganizationLeaderboardServiceQuery,
  ): Promise<Paginated<LeaderboardEntryView>> {
    if (orgAccess.roles.length === 0) {
      throw AnalyticsErrors.insufficientOrgRole();
    }

    if (
      query.from !== undefined &&
      query.to !== undefined &&
      query.from.getTime() > query.to.getTime()
    ) {
      throw AnalyticsErrors.invalidDateRange();
    }

    const limit = query.limit ?? DEFAULT_LEADERBOARD_LIMIT;
    const offset = query.offset ?? 0;

    const { items, total } = await this.queryRepo.getOrganizationLeaderboard({
      organizationId: orgAccess.organizationId,
      organizationType: orgAccess.organizationType,
      trackId: query.trackId,
      testTypeId: query.testTypeId,
      ...(query.gender !== undefined ? { gender: query.gender } : {}),
      ...(query.category !== undefined ? { category: query.category } : {}),
      ...(query.timingMethod !== undefined
        ? { timingMethod: query.timingMethod }
        : {}),
      ...(query.from !== undefined ? { from: query.from } : {}),
      ...(query.to !== undefined ? { to: query.to } : {}),
      limit,
      offset,
    });

    return {
      items,
      total,
      limit,
      offset,
    };
  }
}
