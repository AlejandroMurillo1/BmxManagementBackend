import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { BikeSnapshotV1 } from '../../../equipment';
import { type Gender, OrganizationType } from '../../../iam';
import type { TimingMethod } from '../../../timetrials';
import type {
  AnalyticsQueryRepository,
  AnalyticsVisibilityScopeFilter,
  AthleteDashboardMetricsQuery,
  AthleteDashboardMetricsRecord,
  BlockRecoveryQuery,
  CoachDashboardMetricsQuery,
  CoachDashboardMetricsRecord,
  EvolutionCurveQuery,
  EvolutionPointRecord,
  GroupPersonalRecordEntry,
  LeaderboardEntryRecord,
  OrganizationLeaderboardQuery,
  PersonalRecordEntry,
  PersonalRecordsQuery,
} from '../../domain/repositories/analytics-query.repository.interface';
import type { BlockRoundSample } from '../../domain/services/recovery-analyzer.service';

interface EvolutionRow {
  round_id: string;
  block_id: string;
  session_id: string;
  track_id: string | null;
  track_name: string | null;
  test_type_id: string;
  test_type_name: string;
  round_number: number;
  time_ms: number;
  reaction_time_ms: number | null;
  timing_method: TimingMethod;
  bike_setup_id: string | null;
  recorded_at: Date;
}

interface PersonalRecordRow {
  track_id: string | null;
  track_name: string | null;
  test_type_id: string;
  test_type_name: string;
  round_id: string;
  time_ms: number;
  reaction_time_ms: number | null;
  timing_method: TimingMethod;
  recorded_at: Date;
  bike_snapshot: BikeSnapshotV1;
}

interface RecoverySampleRow {
  round_id: string;
  round_number: number;
  time_ms: number;
  rest_seconds: number | null;
}

interface LeaderboardRow {
  rank: number;
  total_count: number;
  athlete_id: string;
  full_name: string;
  gender: Gender | null;
  category: string | null;
  round_id: string;
  best_time_ms: number;
  reaction_time_ms: number | null;
  timing_method: TimingMethod;
  recorded_at: Date;
  bike_snapshot: BikeSnapshotV1;
}

interface AthleteAttendanceAndLoadRow {
  present_count: number;
  absent_count: number;
  injured_count: number;
  excused_count: number;
  total_srpe_load: number;
  average_rpe_fatigue: string | number | null;
}

interface CountRow {
  count_value: number;
}

interface CoachGroupSummaryRow {
  active_athletes_count: number;
  sessions_in_window_count: number;
  present_count: number;
  absent_count: number;
  injured_count: number;
  excused_count: number;
}

interface FatigueAlertRow {
  athlete_id: string;
  full_name: string;
  session_id: string;
  session_title: string;
  scheduled_at: Date;
  rpe_fatigue: number;
}

interface GroupPrRow {
  athlete_id: string;
  full_name: string;
  track_id: string | null;
  track_name: string | null;
  test_type_id: string;
  test_type_name: string;
  round_id: string;
  time_ms: number;
  timing_method: TimingMethod;
  recorded_at: Date;
}

@Injectable()
export class PostgresAnalyticsQueryRepository implements AnalyticsQueryRepository {
  constructor(private readonly dataSource: DataSource) {}

  async getEvolutionCurve(query: EvolutionCurveQuery): Promise<EvolutionPointRecord[]> {
    const params: unknown[] = [query.athleteId];
    const conditions: string[] = ['r.athlete_id = $1', 'r.is_valid = true'];

    this.appendRoundVisibilityConditions(conditions, params, query.visibilityScope);

    if (query.trackId !== undefined) {
      params.push(query.trackId);
      conditions.push(`s.track_id = $${params.length}`);
    }
    if (query.testTypeId !== undefined) {
      params.push(query.testTypeId);
      conditions.push(`b.test_type_id = $${params.length}`);
    }
    if (query.timingMethod !== undefined) {
      params.push(query.timingMethod);
      conditions.push(`b.timing_method = $${params.length}`);
    }
    if (query.from !== undefined) {
      params.push(query.from);
      conditions.push(`r.recorded_at >= $${params.length}`);
    }
    if (query.to !== undefined) {
      params.push(query.to);
      conditions.push(`r.recorded_at <= $${params.length}`);
    }

    const rows = await this.dataSource.query<EvolutionRow[]>(
      `SELECT
         r.id AS round_id,
         r.block_id,
         b.session_id,
         s.track_id,
         t.name AS track_name,
         b.test_type_id,
         tt.name AS test_type_name,
         r.round_number,
         r.time_ms,
         r.reaction_time_ms,
         b.timing_method,
         r.bike_setup_id,
         r.recorded_at
       FROM timetrials.time_trial_rounds r
       INNER JOIN timetrials.time_trial_blocks b ON b.id = r.block_id
       INNER JOIN training.training_sessions s ON s.id = b.session_id
       LEFT JOIN timetrials.tracks t ON t.id = s.track_id
       INNER JOIN timetrials.test_types tt ON tt.id = b.test_type_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.recorded_at ASC, r.round_number ASC`,
      params,
    );

    return rows.map((row) => ({
      roundId: row.round_id,
      blockId: row.block_id,
      sessionId: row.session_id,
      trackId: row.track_id,
      trackName: row.track_name,
      testTypeId: row.test_type_id,
      testTypeName: row.test_type_name,
      roundNumber: row.round_number,
      timeMs: row.time_ms,
      reactionTimeMs: row.reaction_time_ms,
      timingMethod: row.timing_method,
      bikeSetupId: row.bike_setup_id,
      recordedAt: new Date(row.recorded_at),
    }));
  }

  async getPersonalRecords(query: PersonalRecordsQuery): Promise<PersonalRecordEntry[]> {
    const params: unknown[] = [query.athleteId];
    const conditions: string[] = ['r.athlete_id = $1', 'r.is_valid = true'];

    this.appendRoundVisibilityConditions(conditions, params, query.visibilityScope);

    if (query.trackId !== undefined) {
      params.push(query.trackId);
      conditions.push(`s.track_id = $${params.length}`);
    }
    if (query.testTypeId !== undefined) {
      params.push(query.testTypeId);
      conditions.push(`b.test_type_id = $${params.length}`);
    }

    const rows = await this.dataSource.query<PersonalRecordRow[]>(
      `SELECT *
         FROM (
           SELECT DISTINCT ON (s.track_id, b.test_type_id)
             s.track_id,
             t.name AS track_name,
             b.test_type_id,
             tt.name AS test_type_name,
             r.id AS round_id,
             r.time_ms,
             r.reaction_time_ms,
             b.timing_method,
             r.recorded_at,
             r.bike_snapshot
           FROM timetrials.time_trial_rounds r
           INNER JOIN timetrials.time_trial_blocks b ON b.id = r.block_id
           INNER JOIN training.training_sessions s ON s.id = b.session_id
           LEFT JOIN timetrials.tracks t ON t.id = s.track_id
           INNER JOIN timetrials.test_types tt ON tt.id = b.test_type_id
           WHERE ${conditions.join(' AND ')}
           ORDER BY s.track_id, b.test_type_id, r.time_ms ASC, r.recorded_at ASC
         ) prs
        ORDER BY prs.recorded_at DESC, prs.time_ms ASC`,
      params,
    );

    return rows.map((row) => ({
      trackId: row.track_id,
      trackName: row.track_name,
      testTypeId: row.test_type_id,
      testTypeName: row.test_type_name,
      roundId: row.round_id,
      timeMs: row.time_ms,
      reactionTimeMs: row.reaction_time_ms,
      timingMethod: row.timing_method,
      recordedAt: new Date(row.recorded_at),
      bikeSnapshot: row.bike_snapshot,
    }));
  }

  async getBlockRoundsForRecovery(
    query: BlockRecoveryQuery,
  ): Promise<BlockRoundSample[]> {
    const params: unknown[] = [query.athleteId, query.blockId];
    const conditions: string[] = [
      'r.athlete_id = $1',
      'r.block_id = $2',
      'r.is_valid = true',
    ];

    this.appendRoundVisibilityConditions(conditions, params, query.visibilityScope);

    const rows = await this.dataSource.query<RecoverySampleRow[]>(
      `SELECT
         r.id AS round_id,
         r.round_number,
         r.time_ms,
         r.rest_seconds
       FROM timetrials.time_trial_rounds r
       INNER JOIN timetrials.time_trial_blocks b ON b.id = r.block_id
       INNER JOIN training.training_sessions s ON s.id = b.session_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.round_number ASC`,
      params,
    );

    return rows.map((row) => ({
      roundId: row.round_id,
      roundNumber: row.round_number,
      timeMs: row.time_ms,
      restSeconds: row.rest_seconds,
    }));
  }

  async getOrganizationLeaderboard(
    query: OrganizationLeaderboardQuery,
  ): Promise<{ items: LeaderboardEntryRecord[]; total: number }> {
    const params: unknown[] = [
      query.organizationId,
      query.trackId,
      query.testTypeId,
    ];
    const conditions: string[] = [
      's.track_id = $2',
      'b.test_type_id = $3',
      'r.is_valid = true',
      "r.visibility = 'ORGANIZATION'",
    ];

    if (query.organizationType === OrganizationType.CLUB) {
      conditions.push('(s.organization_id = $1 OR s.organization_id IS NULL)');
    }
    if (query.gender !== undefined) {
      params.push(query.gender);
      conditions.push(`ap.gender = $${params.length}`);
    }
    if (query.category !== undefined) {
      params.push(query.category);
      conditions.push(`lower(btrim(ap.category)) = lower(btrim($${params.length}))`);
    }
    if (query.timingMethod !== undefined) {
      params.push(query.timingMethod);
      conditions.push(`b.timing_method = $${params.length}`);
    }
    if (query.from !== undefined) {
      params.push(query.from);
      conditions.push(`r.recorded_at >= $${params.length}`);
    }
    if (query.to !== undefined) {
      params.push(query.to);
      conditions.push(`r.recorded_at <= $${params.length}`);
    }

    params.push(query.limit);
    const limitIdx = params.length;
    params.push(query.offset);
    const offsetIdx = params.length;

    const rows = await this.dataSource.query<LeaderboardRow[]>(
      `WITH best_per_athlete AS (
         SELECT DISTINCT ON (r.athlete_id)
           r.athlete_id,
           (btrim(u.first_name) || ' ' || btrim(u.last_name)) AS full_name,
           ap.gender,
           ap.category,
           r.id AS round_id,
           r.time_ms AS best_time_ms,
           r.reaction_time_ms,
           b.timing_method,
           r.recorded_at,
           r.bike_snapshot
         FROM timetrials.time_trial_rounds r
         INNER JOIN timetrials.time_trial_blocks b ON b.id = r.block_id
         INNER JOIN training.training_sessions s ON s.id = b.session_id
         INNER JOIN iam.athlete_profiles ap ON ap.id = r.athlete_id
         INNER JOIN iam.users u ON u.id = ap.user_id AND u.is_active = true
         INNER JOIN iam.organization_memberships m
           ON m.user_id = u.id
          AND m.organization_id = $1
          AND m.role = 'ATHLETE'
          AND m.status = 'ACTIVE'
         WHERE ${conditions.join(' AND ')}
         ORDER BY r.athlete_id, r.time_ms ASC, r.recorded_at ASC
       ),
       ranked AS (
         SELECT
           ROW_NUMBER() OVER (ORDER BY best_time_ms ASC, recorded_at ASC, athlete_id ASC)::int AS rank,
           COUNT(*) OVER ()::int AS total_count,
           best_per_athlete.*
         FROM best_per_athlete
       )
       SELECT *
       FROM ranked
       ORDER BY rank ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params,
    );

    const total = rows[0]?.total_count ?? 0;
    return {
      items: rows.map((row) => ({
        rank: row.rank,
        athleteId: row.athlete_id,
        fullName: row.full_name,
        gender: row.gender,
        category: row.category,
        roundId: row.round_id,
        bestTimeMs: row.best_time_ms,
        reactionTimeMs: row.reaction_time_ms,
        timingMethod: row.timing_method,
        recordedAt: new Date(row.recorded_at),
        bikeSnapshot: row.bike_snapshot,
      })),
      total,
    };
  }

  async getAthleteDashboardMetrics(
    query: AthleteDashboardMetricsQuery,
  ): Promise<AthleteDashboardMetricsRecord> {
    const attendanceParams: unknown[] = [
      query.athleteId,
      query.windowStart,
      query.windowEnd,
    ];
    const attendanceConditions: string[] = [
      'a.athlete_id = $1',
      "s.status <> 'CANCELLED'",
      's.scheduled_at >= $2',
      's.scheduled_at <= $3',
    ];
    this.appendSessionVisibilityConditions(
      attendanceConditions,
      attendanceParams,
      query.visibilityScope,
    );

    const roundsParams: unknown[] = [
      query.athleteId,
      query.windowStart,
      query.windowEnd,
    ];
    const roundsConditions: string[] = [
      'r.athlete_id = $1',
      'r.is_valid = true',
      'r.recorded_at >= $2',
      'r.recorded_at <= $3',
    ];
    this.appendRoundVisibilityConditions(
      roundsConditions,
      roundsParams,
      query.visibilityScope,
    );

    const [attendanceRows, validRoundsRows, allPrs] = await Promise.all([
      this.dataSource.query<AthleteAttendanceAndLoadRow[]>(
        `SELECT
           COUNT(*) FILTER (WHERE a.actual_status = 'PRESENT')::int AS present_count,
           COUNT(*) FILTER (WHERE a.actual_status = 'ABSENT')::int AS absent_count,
           COUNT(*) FILTER (WHERE a.actual_status = 'INJURED')::int AS injured_count,
           COUNT(*) FILTER (WHERE a.actual_status = 'EXCUSED')::int AS excused_count,
           COALESCE(
             SUM(a.rpe_fatigue * s.duration_minutes)
               FILTER (
                 WHERE a.actual_status = 'PRESENT'
                   AND a.rpe_fatigue IS NOT NULL
                   AND s.duration_minutes IS NOT NULL
               ),
             0
           )::int AS total_srpe_load,
           ROUND(
             AVG(a.rpe_fatigue::numeric)
               FILTER (WHERE a.actual_status = 'PRESENT' AND a.rpe_fatigue IS NOT NULL),
             2
           ) AS average_rpe_fatigue
         FROM training.session_attendances a
         INNER JOIN training.training_sessions s ON s.id = a.session_id
         WHERE ${attendanceConditions.join(' AND ')}`,
        attendanceParams,
      ),
      this.dataSource.query<CountRow[]>(
        `SELECT COUNT(*)::int AS count_value
           FROM timetrials.time_trial_rounds r
           INNER JOIN timetrials.time_trial_blocks b ON b.id = r.block_id
           INNER JOIN training.training_sessions s ON s.id = b.session_id
          WHERE ${roundsConditions.join(' AND ')}`,
        roundsParams,
      ),
      this.getPersonalRecords({
        athleteId: query.athleteId,
        visibilityScope: query.visibilityScope,
      }),
    ]);

    const att = attendanceRows[0]!;
    const avgRpe =
      att.average_rpe_fatigue !== null ? Number(att.average_rpe_fatigue) : null;

    return {
      attendanceCounts: {
        presentCount: att.present_count,
        absentCount: att.absent_count,
        injuredCount: att.injured_count,
        excusedCount: att.excused_count,
      },
      trainingLoad: {
        totalSrpeLoad: att.total_srpe_load,
        averageRpeFatigue: avgRpe,
        presentSessionsCount: att.present_count,
      },
      validRoundsInWindowCount: validRoundsRows[0]!.count_value,
      recentPersonalRecords: allPrs.slice(0, 5),
    };
  }

  async getCoachDashboardMetrics(
    query: CoachDashboardMetricsQuery,
  ): Promise<CoachDashboardMetricsRecord> {
    const isClub = query.organizationType === OrganizationType.CLUB;
    const roundOriginClause = isClub
      ? 'AND (s.organization_id = $1 OR s.organization_id IS NULL)'
      : '';
    const fatigueSessionOriginClause = isClub
      ? 'AND s.organization_id = $1'
      : "AND s.visibility = 'ORGANIZATION'";

    const [summaryRows, fatigueRows, roundCountRows, groupPrRows] =
      await Promise.all([
        this.dataSource.query<CoachGroupSummaryRow[]>(
          `SELECT
             (
               SELECT COUNT(*)::int
                 FROM iam.organization_memberships m
                 INNER JOIN iam.users u ON u.id = m.user_id AND u.is_active = true
                 INNER JOIN iam.athlete_profiles ap ON ap.user_id = u.id
                WHERE m.organization_id = $1
                  AND m.role = 'ATHLETE'
                  AND m.status = 'ACTIVE'
             ) AS active_athletes_count,
             (
               SELECT COUNT(*)::int
                 FROM training.training_sessions s
                WHERE s.organization_id = $1
                  AND s.status <> 'CANCELLED'
                  AND s.scheduled_at >= $2
                  AND s.scheduled_at <= $3
             ) AS sessions_in_window_count,
             COUNT(*) FILTER (WHERE a.actual_status = 'PRESENT')::int AS present_count,
             COUNT(*) FILTER (WHERE a.actual_status = 'ABSENT')::int AS absent_count,
             COUNT(*) FILTER (WHERE a.actual_status = 'INJURED')::int AS injured_count,
             COUNT(*) FILTER (WHERE a.actual_status = 'EXCUSED')::int AS excused_count
           FROM training.session_attendances a
           INNER JOIN training.training_sessions s ON s.id = a.session_id
           INNER JOIN iam.athlete_profiles ap ON ap.id = a.athlete_id
           INNER JOIN iam.users u ON u.id = ap.user_id AND u.is_active = true
           INNER JOIN iam.organization_memberships m
             ON m.user_id = u.id
            AND m.organization_id = $1
            AND m.role = 'ATHLETE'
            AND m.status = 'ACTIVE'
           WHERE s.organization_id = $1
             AND s.status <> 'CANCELLED'
             AND s.scheduled_at >= $2
             AND s.scheduled_at <= $3`,
          [query.organizationId, query.windowStart, query.windowEnd],
        ),
        this.dataSource.query<FatigueAlertRow[]>(
          `WITH latest_present AS (
             SELECT DISTINCT ON (a.athlete_id)
               a.athlete_id,
               (btrim(u.first_name) || ' ' || btrim(u.last_name)) AS full_name,
               s.id AS session_id,
               s.title AS session_title,
               s.scheduled_at,
               a.rpe_fatigue
             FROM training.session_attendances a
             INNER JOIN training.training_sessions s ON s.id = a.session_id
             INNER JOIN iam.athlete_profiles ap ON ap.id = a.athlete_id
             INNER JOIN iam.users u ON u.id = ap.user_id AND u.is_active = true
             INNER JOIN iam.organization_memberships m
               ON m.user_id = u.id
              AND m.organization_id = $1
              AND m.role = 'ATHLETE'
              AND m.status = 'ACTIVE'
             WHERE a.actual_status = 'PRESENT'
               AND s.status <> 'CANCELLED'
               AND s.scheduled_at <= $3
               ${fatigueSessionOriginClause}
             ORDER BY a.athlete_id, s.scheduled_at DESC
           )
           SELECT
             athlete_id,
             full_name,
             session_id,
             session_title,
             scheduled_at,
             rpe_fatigue
           FROM latest_present
           WHERE scheduled_at >= $2
             AND rpe_fatigue IS NOT NULL
             AND rpe_fatigue >= 8
           ORDER BY rpe_fatigue DESC, scheduled_at DESC`,
          [query.organizationId, query.fatigueAlertSince, query.windowEnd],
        ),
        this.dataSource.query<CountRow[]>(
          `SELECT COUNT(*)::int AS count_value
             FROM timetrials.time_trial_rounds r
             INNER JOIN timetrials.time_trial_blocks b ON b.id = r.block_id
             INNER JOIN training.training_sessions s ON s.id = b.session_id
             INNER JOIN iam.athlete_profiles ap ON ap.id = r.athlete_id
             INNER JOIN iam.users u ON u.id = ap.user_id AND u.is_active = true
             INNER JOIN iam.organization_memberships m
               ON m.user_id = u.id
              AND m.organization_id = $1
              AND m.role = 'ATHLETE'
              AND m.status = 'ACTIVE'
            WHERE r.is_valid = true
              AND r.visibility = 'ORGANIZATION'
              AND r.recorded_at >= $2
              AND r.recorded_at <= $3
              ${roundOriginClause}`,
          [query.organizationId, query.windowStart, query.windowEnd],
        ),
        this.dataSource.query<GroupPrRow[]>(
          `SELECT *
             FROM (
               SELECT DISTINCT ON (r.athlete_id, s.track_id, b.test_type_id)
                 r.athlete_id,
                 (btrim(u.first_name) || ' ' || btrim(u.last_name)) AS full_name,
                 s.track_id,
                 t.name AS track_name,
                 b.test_type_id,
                 tt.name AS test_type_name,
                 r.id AS round_id,
                 r.time_ms,
                 b.timing_method,
                 r.recorded_at
               FROM timetrials.time_trial_rounds r
               INNER JOIN timetrials.time_trial_blocks b ON b.id = r.block_id
               INNER JOIN training.training_sessions s ON s.id = b.session_id
               LEFT JOIN timetrials.tracks t ON t.id = s.track_id
               INNER JOIN timetrials.test_types tt ON tt.id = b.test_type_id
               INNER JOIN iam.athlete_profiles ap ON ap.id = r.athlete_id
               INNER JOIN iam.users u ON u.id = ap.user_id AND u.is_active = true
               INNER JOIN iam.organization_memberships m
                 ON m.user_id = u.id
                AND m.organization_id = $1
                AND m.role = 'ATHLETE'
                AND m.status = 'ACTIVE'
               WHERE r.is_valid = true
                 AND r.visibility = 'ORGANIZATION'
                 AND r.recorded_at >= $2
                 AND r.recorded_at <= $3
                 ${roundOriginClause}
               ORDER BY r.athlete_id, s.track_id, b.test_type_id, r.time_ms ASC, r.recorded_at ASC
             ) group_prs
            ORDER BY group_prs.recorded_at DESC, group_prs.time_ms ASC
            LIMIT 5`,
          [query.organizationId, query.windowStart, query.windowEnd],
        ),
      ]);

    const summary = summaryRows[0]!;
    const recentGroupPersonalRecords: GroupPersonalRecordEntry[] = groupPrRows.map(
      (row) => ({
        athleteId: row.athlete_id,
        fullName: row.full_name,
        trackId: row.track_id,
        trackName: row.track_name,
        testTypeId: row.test_type_id,
        testTypeName: row.test_type_name,
        roundId: row.round_id,
        timeMs: row.time_ms,
        timingMethod: row.timing_method,
        recordedAt: new Date(row.recorded_at),
      }),
    );

    return {
      activeAthletesCount: summary.active_athletes_count,
      sessionsInWindowCount: summary.sessions_in_window_count,
      attendanceCounts: {
        presentCount: summary.present_count,
        absentCount: summary.absent_count,
        injuredCount: summary.injured_count,
        excusedCount: summary.excused_count,
      },
      fatigueAlerts: fatigueRows.map((row) => ({
        athleteId: row.athlete_id,
        fullName: row.full_name,
        sessionId: row.session_id,
        sessionTitle: row.session_title,
        scheduledAt: new Date(row.scheduled_at),
        rpeFatigue: row.rpe_fatigue,
      })),
      validRoundsInWindowCount: roundCountRows[0]!.count_value,
      recentGroupPersonalRecords,
    };
  }

  private appendRoundVisibilityConditions(
    conditions: string[],
    params: unknown[],
    scope: AnalyticsVisibilityScopeFilter,
  ): void {
    if (scope.includePrivate) {
      return;
    }

    conditions.push("r.visibility = 'ORGANIZATION'");
    if (!scope.allOrigins) {
      params.push([...scope.originOrganizationIds]);
      conditions.push(
        `(s.organization_id = ANY($${params.length}::uuid[]) OR s.organization_id IS NULL)`,
      );
    }
  }

  private appendSessionVisibilityConditions(
    conditions: string[],
    params: unknown[],
    scope: AnalyticsVisibilityScopeFilter,
  ): void {
    if (scope.includePrivate) {
      return;
    }

    conditions.push("s.visibility = 'ORGANIZATION'");
    if (!scope.allOrigins) {
      params.push([...scope.originOrganizationIds]);
      conditions.push(`s.organization_id = ANY($${params.length}::uuid[])`);
    }
  }
}
