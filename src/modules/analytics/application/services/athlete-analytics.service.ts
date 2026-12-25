import { Inject, Injectable } from '@nestjs/common';
import type { AthleteReadScope } from '../../../iam';
import type { TimingMethod } from '../../../timetrials';
import { AnalyticsErrors } from '../../domain/errors/analytics.errors';
import {
  ANALYTICS_QUERY_REPOSITORY,
  type AnalyticsQueryRepository,
} from '../../domain/repositories/analytics-query.repository.interface';
import { RecoveryAnalyzerService } from '../../domain/services/recovery-analyzer.service';
import type { EvolutionPointView } from '../views/evolution-point.view';
import type { PersonalRecordView } from '../views/personal-record.view';
import type { RecoveryAnalysisView } from '../views/recovery-analysis.view';
import { toAnalyticsVisibilityScope } from './visibility-scope.mapper';

export interface EvolutionCurveServiceFilter {
  readonly trackId?: string;
  readonly testTypeId?: string;
  readonly timingMethod?: TimingMethod;
  readonly from?: Date;
  readonly to?: Date;
}

export interface PersonalRecordsServiceFilter {
  readonly trackId?: string;
  readonly testTypeId?: string;
}

@Injectable()
export class AthleteAnalyticsService {
  constructor(
    @Inject(ANALYTICS_QUERY_REPOSITORY)
    private readonly queryRepo: AnalyticsQueryRepository,
    private readonly recoveryAnalyzer: RecoveryAnalyzerService,
  ) {}

  async getAthleteEvolutionCurve(
    athleteId: string,
    readScope: AthleteReadScope,
    filter: EvolutionCurveServiceFilter,
  ): Promise<EvolutionPointView[]> {
    const visibilityScope = toAnalyticsVisibilityScope(readScope);

    if (
      filter.from !== undefined &&
      filter.to !== undefined &&
      filter.from.getTime() > filter.to.getTime()
    ) {
      throw AnalyticsErrors.invalidDateRange();
    }

    return this.queryRepo.getEvolutionCurve({
      athleteId,
      visibilityScope,
      ...(filter.trackId !== undefined ? { trackId: filter.trackId } : {}),
      ...(filter.testTypeId !== undefined ? { testTypeId: filter.testTypeId } : {}),
      ...(filter.timingMethod !== undefined
        ? { timingMethod: filter.timingMethod }
        : {}),
      ...(filter.from !== undefined ? { from: filter.from } : {}),
      ...(filter.to !== undefined ? { to: filter.to } : {}),
    });
  }

  async getAthletePersonalRecords(
    athleteId: string,
    readScope: AthleteReadScope,
    filter: PersonalRecordsServiceFilter,
  ): Promise<PersonalRecordView[]> {
    const visibilityScope = toAnalyticsVisibilityScope(readScope);

    return this.queryRepo.getPersonalRecords({
      athleteId,
      visibilityScope,
      ...(filter.trackId !== undefined ? { trackId: filter.trackId } : {}),
      ...(filter.testTypeId !== undefined ? { testTypeId: filter.testTypeId } : {}),
    });
  }

  async analyzeAthleteBlockRecovery(
    athleteId: string,
    blockId: string,
    readScope: AthleteReadScope,
  ): Promise<RecoveryAnalysisView> {
    const visibilityScope = toAnalyticsVisibilityScope(readScope);
    const rounds = await this.queryRepo.getBlockRoundsForRecovery({
      athleteId,
      blockId,
      visibilityScope,
    });

    if (rounds.length === 0) {
      throw AnalyticsErrors.blockNotFound();
    }

    const analysis = this.recoveryAnalyzer.analyzeBlockRecovery(rounds);
    return {
      athleteId,
      blockId,
      roundsCount: rounds.length,
      transitions: analysis.transitions,
      bestRestBucket: analysis.bestRestBucket,
      avgDeltaMs: analysis.avgDeltaMs,
    };
  }
}
