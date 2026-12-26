import type { BikeSnapshotV1 } from '../../../equipment';
import type { Gender, OrganizationType } from '../../../iam';
import type { TimingMethod } from '../../../timetrials';
import type { AttendanceCountsSample } from '../services/attendance-rate-calculator.service';
import type { BlockRoundSample } from '../services/recovery-analyzer.service';

export const ANALYTICS_QUERY_REPOSITORY = Symbol('ANALYTICS_QUERY_REPOSITORY');

export interface AnalyticsVisibilityScopeFilter {
  readonly includePrivate: boolean;
  readonly allOrigins: boolean;
  readonly originOrganizationIds: readonly string[];
}

export interface EvolutionCurveQuery {
  readonly athleteId: string;
  readonly visibilityScope: AnalyticsVisibilityScopeFilter;
  readonly trackId?: string;
  readonly testTypeId?: string;
  readonly timingMethod?: TimingMethod;
  readonly from?: Date;
  readonly to?: Date;
}

export interface EvolutionPointRecord {
  readonly roundId: string;
  readonly blockId: string;
  readonly sessionId: string;
  readonly trackId: string | null;
  readonly trackName: string | null;
  readonly testTypeId: string;
  readonly testTypeName: string;
  readonly roundNumber: number;
  readonly timeMs: number;
  readonly reactionTimeMs: number | null;
  readonly timingMethod: TimingMethod;
  readonly bikeSetupId: string | null;
  readonly recordedAt: Date;
}

export interface PersonalRecordsQuery {
  readonly athleteId: string;
  readonly visibilityScope: AnalyticsVisibilityScopeFilter;
  readonly trackId?: string;
  readonly testTypeId?: string;
}

export interface PersonalRecordEntry {
  readonly trackId: string | null;
  readonly trackName: string | null;
  readonly testTypeId: string;
  readonly testTypeName: string;
  readonly roundId: string;
  readonly timeMs: number;
  readonly reactionTimeMs: number | null;
  readonly timingMethod: TimingMethod;
  readonly recordedAt: Date;
  readonly bikeSnapshot: BikeSnapshotV1;
}

export interface BlockRecoveryQuery {
  readonly athleteId: string;
  readonly blockId: string;
  readonly visibilityScope: AnalyticsVisibilityScopeFilter;
}

export interface OrganizationLeaderboardQuery {
  readonly organizationId: string;
  readonly organizationType: OrganizationType;
  readonly trackId: string;
  readonly testTypeId: string;
  readonly gender?: Gender;
  readonly category?: string;
  readonly timingMethod?: TimingMethod;
  readonly from?: Date;
  readonly to?: Date;
  readonly limit: number;
  readonly offset: number;
}

export interface LeaderboardEntryRecord {
  readonly rank: number;
  readonly athleteId: string;
  readonly fullName: string;
  readonly gender: Gender | null;
  readonly category: string | null;
  readonly roundId: string;
  readonly bestTimeMs: number;
  readonly reactionTimeMs: number | null;
  readonly timingMethod: TimingMethod;
  readonly recordedAt: Date;
  readonly bikeSnapshot: BikeSnapshotV1;
}

export interface AthleteDashboardMetricsQuery {
  readonly athleteId: string;
  readonly visibilityScope: AnalyticsVisibilityScopeFilter;
  readonly windowStart: Date;
  readonly windowEnd: Date;
}

export interface AthleteTrainingLoadMetrics {
  readonly totalSrpeLoad: number;
  readonly averageRpeFatigue: number | null;
  readonly presentSessionsCount: number;
}

export interface AthleteDashboardMetricsRecord {
  readonly attendanceCounts: AttendanceCountsSample;
  readonly trainingLoad: AthleteTrainingLoadMetrics;
  readonly validRoundsInWindowCount: number;
  readonly recentPersonalRecords: PersonalRecordEntry[];
}

export interface CoachDashboardMetricsQuery {
  readonly organizationId: string;
  readonly organizationType: OrganizationType;
  readonly windowStart: Date;
  readonly windowEnd: Date;
  readonly fatigueAlertSince: Date;
}

export interface CoachFatigueAlertRecord {
  readonly athleteId: string;
  readonly fullName: string;
  readonly sessionId: string;
  readonly sessionTitle: string;
  readonly scheduledAt: Date;
  readonly rpeFatigue: number;
}

export interface GroupPersonalRecordEntry {
  readonly athleteId: string;
  readonly fullName: string;
  readonly trackId: string | null;
  readonly trackName: string | null;
  readonly testTypeId: string;
  readonly testTypeName: string;
  readonly roundId: string;
  readonly timeMs: number;
  readonly timingMethod: TimingMethod;
  readonly recordedAt: Date;
}

export interface CoachDashboardMetricsRecord {
  readonly activeAthletesCount: number;
  readonly sessionsInWindowCount: number;
  readonly attendanceCounts: AttendanceCountsSample;
  readonly fatigueAlerts: CoachFatigueAlertRecord[];
  readonly validRoundsInWindowCount: number;
  readonly recentGroupPersonalRecords: GroupPersonalRecordEntry[];
}

export interface AnalyticsQueryRepository {
  getEvolutionCurve(query: EvolutionCurveQuery): Promise<EvolutionPointRecord[]>;
  getPersonalRecords(query: PersonalRecordsQuery): Promise<PersonalRecordEntry[]>;
  getBlockRoundsForRecovery(query: BlockRecoveryQuery): Promise<BlockRoundSample[]>;
  getOrganizationLeaderboard(
    query: OrganizationLeaderboardQuery,
  ): Promise<{ items: LeaderboardEntryRecord[]; total: number }>;
  getAthleteDashboardMetrics(
    query: AthleteDashboardMetricsQuery,
  ): Promise<AthleteDashboardMetricsRecord>;
  getCoachDashboardMetrics(
    query: CoachDashboardMetricsQuery,
  ): Promise<CoachDashboardMetricsRecord>;
}
