import type { DataSource } from 'typeorm';
import { AttendanceRateCalculatorService } from '../../../src/modules/analytics/domain/services/attendance-rate-calculator.service';
import { PostgresAnalyticsQueryRepository } from '../../../src/modules/analytics/infrastructure/queries/postgres-analytics-query.repository';
import { Gender, OrganizationType } from '../../../src/modules/iam';
import { RelativeStrengthCalculatorService } from '../../../src/modules/physical/domain/services/relative-strength-calculator.service';
import { TypeOrmBodyMeasurementRepository } from '../../../src/modules/physical/infrastructure/persistence/repositories/typeorm-body-measurement.repository';
import { TypeOrmOneRmRecordRepository } from '../../../src/modules/physical/infrastructure/persistence/repositories/typeorm-one-rm-record.repository';
import { TimingMethod } from '../../../src/modules/timetrials';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import {
  insertAthleteProfile,
  insertBodyMeasurement,
  insertMembership,
  insertOneRmRecord,
  insertOrganization,
  insertSessionAttendance,
  insertTimeTrialBlock,
  insertTimeTrialRound,
  insertTrainingSession,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

const CALI_TRACK_ID = '20000000-0000-4000-8000-000000000001';
const MEDELLIN_TRACK_ID = '20000000-0000-4000-8000-000000000002';
const FULL_LAP_TYPE_ID = '30000000-0000-4000-8000-000000000001';
const HOLESHOT_TYPE_ID = '30000000-0000-4000-8000-000000000002';
const BACK_SQUAT_ID = '40000000-0000-4000-8000-000000000001';

describe('PostgresAnalyticsQueryRepository (Integration)', () => {
  let ds: DataSource;
  let repo: PostgresAnalyticsQueryRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new PostgresAnalyticsQueryRepository(ds);
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-AN-01] should query getEvolutionCurve and getBlockRoundsForRecovery honoring OWNER vs CLUB STAFF vs SELECTION STAFF scopes and optional filters', async () => {
    const coach = await insertUser(ds);
    const athleteUser = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: athleteUser.id });
    const clubA = await insertOrganization(ds, {
      name: 'Club A',
      type: 'CLUB',
      createdBy: coach.id,
    });
    const clubB = await insertOrganization(ds, {
      name: 'Club B',
      type: 'CLUB',
      createdBy: coach.id,
    });

    const clubASession = await insertTrainingSession(ds, {
      organizationId: clubA.id,
      trackId: CALI_TRACK_ID,
      scheduledAt: new Date('2026-04-01T14:00:00.000Z'),
      createdBy: coach.id,
    });
    const clubABlock = await insertTimeTrialBlock(ds, {
      sessionId: clubASession.id,
      testTypeId: HOLESHOT_TYPE_ID,
      timingMethod: 'PHOTOCELL',
      createdBy: coach.id,
    });

    const r1 = await insertTimeTrialRound(ds, {
      blockId: clubABlock.id,
      athleteId: athlete.id,
      roundNumber: 1,
      timeMs: 3250,
      restSeconds: null,
      recordedAt: new Date('2026-04-01T14:10:00.000Z'),
      recordedBy: coach.id,
    });
    const r2 = await insertTimeTrialRound(ds, {
      blockId: clubABlock.id,
      athleteId: athlete.id,
      roundNumber: 2,
      timeMs: 3180,
      restSeconds: 180,
      recordedAt: new Date('2026-04-01T14:15:00.000Z'),
      recordedBy: coach.id,
    });
    const r3 = await insertTimeTrialRound(ds, {
      blockId: clubABlock.id,
      athleteId: athlete.id,
      roundNumber: 3,
      timeMs: 3150,
      restSeconds: 240,
      recordedAt: new Date('2026-04-01T14:20:00.000Z'),
      recordedBy: coach.id,
    });
    // Invalid round -> must always be excluded
    await insertTimeTrialRound(ds, {
      blockId: clubABlock.id,
      athleteId: athlete.id,
      roundNumber: 4,
      timeMs: 2800,
      isValid: false,
      invalidationReason: 'Salida falsa',
      recordedAt: new Date('2026-04-01T14:25:00.000Z'),
      recordedBy: coach.id,
    });

    // Private autonomous round
    const autoSession = await insertTrainingSession(ds, {
      organizationId: null,
      trackId: CALI_TRACK_ID,
      visibility: 'PRIVATE',
      scheduledAt: new Date('2026-04-02T10:00:00.000Z'),
      createdBy: athleteUser.id,
    });
    const autoBlock = await insertTimeTrialBlock(ds, {
      sessionId: autoSession.id,
      testTypeId: HOLESHOT_TYPE_ID,
      timingMethod: 'MANUAL_STOPWATCH',
      createdBy: athleteUser.id,
    });
    const rPrivate = await insertTimeTrialRound(ds, {
      blockId: autoBlock.id,
      athleteId: athlete.id,
      roundNumber: 1,
      timeMs: 3120,
      visibility: 'PRIVATE',
      recordedAt: new Date('2026-04-02T10:15:00.000Z'),
      recordedBy: athleteUser.id,
    });

    // Club B round
    const clubBSession = await insertTrainingSession(ds, {
      organizationId: clubB.id,
      trackId: MEDELLIN_TRACK_ID,
      scheduledAt: new Date('2026-04-03T14:00:00.000Z'),
      createdBy: coach.id,
    });
    const clubBBlock = await insertTimeTrialBlock(ds, {
      sessionId: clubBSession.id,
      testTypeId: FULL_LAP_TYPE_ID,
      timingMethod: 'TRANSPONDER',
      createdBy: coach.id,
    });
    const rClubB = await insertTimeTrialRound(ds, {
      blockId: clubBBlock.id,
      athleteId: athlete.id,
      roundNumber: 1,
      timeMs: 33400,
      recordedAt: new Date('2026-04-03T14:15:00.000Z'),
      recordedBy: coach.id,
    });

    // OWNER sees 3 Club A + 1 PRIVATE + 1 Club B (5 total; invalid excluded)
    const ownerEvolution = await repo.getEvolutionCurve({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: true,
        allOrigins: true,
        originOrganizationIds: [],
      },
    });
    expect(ownerEvolution.map((p) => p.roundId)).toEqual([
      r1.id,
      r2.id,
      r3.id,
      rPrivate.id,
      rClubB.id,
    ]);

    // Optional filters on evolution curve
    const filteredEvolution = await repo.getEvolutionCurve({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: true,
        allOrigins: true,
        originOrganizationIds: [],
      },
      trackId: CALI_TRACK_ID,
      testTypeId: HOLESHOT_TYPE_ID,
      timingMethod: TimingMethod.PHOTOCELL,
      from: new Date('2026-04-01T14:12:00.000Z'),
      to: new Date('2026-04-01T14:21:00.000Z'),
    });
    expect(filteredEvolution.map((p) => p.roundId)).toEqual([r2.id, r3.id]);

    // CLUB A STAFF sees ONLY Club A ORGANIZATION rounds (excludes PRIVATE and Club B)
    const clubStaffEvolution = await repo.getEvolutionCurve({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: false,
        allOrigins: false,
        originOrganizationIds: [clubA.id],
      },
    });
    expect(clubStaffEvolution.map((p) => p.roundId)).toEqual([r1.id, r2.id, r3.id]);

    // SELECTION STAFF sees all ORGANIZATION rounds across Club A and Club B (excludes PRIVATE)
    const selectionStaffEvolution = await repo.getEvolutionCurve({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: false,
        allOrigins: true,
        originOrganizationIds: [],
      },
    });
    expect(selectionStaffEvolution.map((p) => p.roundId)).toEqual([
      r1.id,
      r2.id,
      r3.id,
      rClubB.id,
    ]);

    // Recovery block rounds ordered by roundNumber ASC (excludes invalid r4; respects visibility)
    const clubBlockSamples = await repo.getBlockRoundsForRecovery({
      athleteId: athlete.id,
      blockId: clubABlock.id,
      visibilityScope: {
        includePrivate: false,
        allOrigins: false,
        originOrganizationIds: [clubA.id],
      },
    });
    expect(clubBlockSamples).toEqual([
      { roundId: r1.id, roundNumber: 1, timeMs: 3250, restSeconds: null },
      { roundId: r2.id, roundNumber: 2, timeMs: 3180, restSeconds: 180 },
      { roundId: r3.id, roundNumber: 3, timeMs: 3150, restSeconds: 240 },
    ]);

    const hiddenPrivateBlock = await repo.getBlockRoundsForRecovery({
      athleteId: athlete.id,
      blockId: autoBlock.id,
      visibilityScope: {
        includePrivate: false,
        allOrigins: true,
        originOrganizationIds: [],
      },
    });
    expect(hiddenPrivateBlock).toEqual([]);
  });

  it('[INT-AN-02] [INT-AN-03] should return 1 Personal Record per (track, testType) with exact bike_snapshot while excluding invalidated faster rounds', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const club = await insertOrganization(ds, { createdBy: user.id });

    const caliSession = await insertTrainingSession(ds, {
      organizationId: club.id,
      trackId: CALI_TRACK_ID,
      createdBy: user.id,
    });
    const medellinSession = await insertTrainingSession(ds, {
      organizationId: club.id,
      trackId: MEDELLIN_TRACK_ID,
      createdBy: user.id,
    });

    const caliHoleshotBlock = await insertTimeTrialBlock(ds, {
      sessionId: caliSession.id,
      testTypeId: HOLESHOT_TYPE_ID,
      createdBy: user.id,
    });
    const medellinLapBlock = await insertTimeTrialBlock(ds, {
      sessionId: medellinSession.id,
      testTypeId: FULL_LAP_TYPE_ID,
      createdBy: user.id,
    });

    const prSnapshot = {
      schemaVersion: 1,
      bikeSetupId: '550e8400-e29b-41d4-a716-446655440077',
      name: 'Meybo PR 45x16',
      wheelClass: 'CLASS_20',
      frame: 'Meybo HSX',
      frameSize: 'Pro XXL',
      handlebar: null,
      handlebarRiseIn: null,
      crankLengthMm: 175,
      chainringTeeth: 45,
      rearCogTeeth: 16,
      rearTire: {
        id: '10000000-0000-4000-8000-000000000006',
        brand: 'Maxxis',
        model: 'Torch',
        sizeLabel: '20 x 1.75',
        effectiveCircumferenceMm: 1554.77,
        effectiveDiameterIn: 19.48,
      },
      frontTire: null,
      psiFront: 90,
      psiRear: 95,
      computedGearing: { rolloutM: 4.37, gearInches: 54.79, gainRatio: 3.98 },
      capturedAt: '2026-04-05T15:00:00.000Z',
    };

    // INT-AN-03: Fastest round (2950 ms) is INVALID -> must be excluded
    await insertTimeTrialRound(ds, {
      blockId: caliHoleshotBlock.id,
      athleteId: athlete.id,
      roundNumber: 1,
      timeMs: 2950,
      isValid: false,
      invalidationReason: 'Falla fotocelda',
      recordedBy: user.id,
    });
    // Slower valid round (3220 ms)
    await insertTimeTrialRound(ds, {
      blockId: caliHoleshotBlock.id,
      athleteId: athlete.id,
      roundNumber: 2,
      timeMs: 3220,
      recordedBy: user.id,
    });
    // True valid PR (3110 ms) with custom prSnapshot
    const caliPrRound = await insertTimeTrialRound(ds, {
      blockId: caliHoleshotBlock.id,
      athleteId: athlete.id,
      roundNumber: 3,
      timeMs: 3110,
      bikeSnapshot: prSnapshot,
      recordedBy: user.id,
    });

    const medellinPrRound = await insertTimeTrialRound(ds, {
      blockId: medellinLapBlock.id,
      athleteId: athlete.id,
      roundNumber: 1,
      timeMs: 34200,
      recordedBy: user.id,
    });

    const prs = await repo.getPersonalRecords({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: true,
        allOrigins: true,
        originOrganizationIds: [],
      },
    });
    expect(prs).toHaveLength(2);

    const caliPr = prs.find((p) => p.trackId === CALI_TRACK_ID);
    expect(caliPr).toMatchObject({
      trackId: CALI_TRACK_ID,
      trackName: 'Pista Challenger Cali',
      testTypeId: HOLESHOT_TYPE_ID,
      testTypeName: 'Holeshot',
      roundId: caliPrRound.id,
      timeMs: 3110,
      bikeSnapshot: prSnapshot,
    });

    const filteredPrs = await repo.getPersonalRecords({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: false,
        allOrigins: false,
        originOrganizationIds: [club.id],
      },
      trackId: MEDELLIN_TRACK_ID,
      testTypeId: FULL_LAP_TYPE_ID,
    });
    expect(filteredPrs).toHaveLength(1);
    expect(filteredPrs[0]?.roundId).toBe(medellinPrRound.id);
  });

  it('[INT-AN-04] [INT-AN-05] should rank organization leaderboards with demographic filters and enforce SELECTION > CLUB origin aggregation', async () => {
    const staff = await insertUser(ds);
    const clubC = await insertOrganization(ds, {
      name: 'Club C',
      type: 'CLUB',
      createdBy: staff.id,
    });
    const clubOther = await insertOrganization(ds, {
      name: 'Club Otro',
      type: 'CLUB',
      createdBy: staff.id,
    });
    const selectionS = await insertOrganization(ds, {
      name: 'Selección Nacional',
      type: 'SELECTION',
      createdBy: staff.id,
    });

    // Athlete 1: FEMALE Junior active in BOTH Club C and Selection S
    const u1 = await insertUser(ds, { firstName: 'Valentina', lastName: 'Muñoz' });
    const a1 = await insertAthleteProfile(ds, {
      userId: u1.id,
      gender: 'FEMALE',
      category: 'Junior',
    });
    await insertMembership(ds, {
      userId: u1.id,
      organizationId: clubC.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: u1.id,
      organizationId: selectionS.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });

    // Athlete 2: FEMALE Junior active in Club C and Selection S
    const u2 = await insertUser(ds, { firstName: 'Gabriela', lastName: 'Bollé' });
    const a2 = await insertAthleteProfile(ds, {
      userId: u2.id,
      gender: 'FEMALE',
      category: 'Junior',
    });
    await insertMembership(ds, {
      userId: u2.id,
      organizationId: clubC.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: u2.id,
      organizationId: selectionS.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });

    // Athlete 3: FEMALE Junior with REVOKED membership in Club C -> excluded
    const u3 = await insertUser(ds, { firstName: 'Camila', lastName: 'Revocada' });
    const a3 = await insertAthleteProfile(ds, {
      userId: u3.id,
      gender: 'FEMALE',
      category: 'Junior',
    });
    await insertMembership(ds, {
      userId: u3.id,
      organizationId: clubC.id,
      role: 'ATHLETE',
      status: 'REVOKED',
    });

    // Athlete 4: MALE Junior active in Club C -> excluded by gender='FEMALE'
    const u4 = await insertUser(ds, { firstName: 'Mateo', lastName: 'Carmona' });
    const a4 = await insertAthleteProfile(ds, {
      userId: u4.id,
      gender: 'MALE',
      category: 'Junior',
    });
    await insertMembership(ds, {
      userId: u4.id,
      organizationId: clubC.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });

    const clubCSession = await insertTrainingSession(ds, {
      organizationId: clubC.id,
      trackId: CALI_TRACK_ID,
      createdBy: staff.id,
    });
    const clubCBlock = await insertTimeTrialBlock(ds, {
      sessionId: clubCSession.id,
      testTypeId: HOLESHOT_TYPE_ID,
      timingMethod: 'PHOTOCELL',
      createdBy: staff.id,
    });

    // Athlete 2 best valid = 3190 (plus slower 3260 and invalid 2990)
    await insertTimeTrialRound(ds, {
      blockId: clubCBlock.id,
      athleteId: a2.id,
      roundNumber: 1,
      timeMs: 3260,
      recordedAt: new Date('2026-04-05T14:00:00.000Z'),
      recordedBy: staff.id,
    });
    await insertTimeTrialRound(ds, {
      blockId: clubCBlock.id,
      athleteId: a2.id,
      roundNumber: 2,
      timeMs: 3190,
      recordedAt: new Date('2026-04-05T14:05:00.000Z'),
      recordedBy: staff.id,
    });
    await insertTimeTrialRound(ds, {
      blockId: clubCBlock.id,
      athleteId: a2.id,
      roundNumber: 3,
      timeMs: 2990,
      isValid: false,
      invalidationReason: 'Caída',
      recordedAt: new Date('2026-04-05T14:10:00.000Z'),
      recordedBy: staff.id,
    });

    // Athlete 1 valid in Club C = 3210; ALSO has faster 3140 in ClubOther AND faster 3050 PRIVATE
    await insertTimeTrialRound(ds, {
      blockId: clubCBlock.id,
      athleteId: a1.id,
      roundNumber: 1,
      timeMs: 3210,
      recordedAt: new Date('2026-04-05T14:02:00.000Z'),
      recordedBy: staff.id,
    });

    const otherClubSession = await insertTrainingSession(ds, {
      organizationId: clubOther.id,
      trackId: CALI_TRACK_ID,
      createdBy: staff.id,
    });
    const otherClubBlock = await insertTimeTrialBlock(ds, {
      sessionId: otherClubSession.id,
      testTypeId: HOLESHOT_TYPE_ID,
      timingMethod: 'PHOTOCELL',
      createdBy: staff.id,
    });
    await insertTimeTrialRound(ds, {
      blockId: otherClubBlock.id,
      athleteId: a1.id,
      roundNumber: 1,
      timeMs: 3140,
      recordedAt: new Date('2026-04-06T14:00:00.000Z'),
      recordedBy: staff.id,
    });

    const autoSession = await insertTrainingSession(ds, {
      organizationId: null,
      trackId: CALI_TRACK_ID,
      visibility: 'PRIVATE',
      createdBy: u1.id,
    });
    const autoBlock = await insertTimeTrialBlock(ds, {
      sessionId: autoSession.id,
      testTypeId: HOLESHOT_TYPE_ID,
      timingMethod: 'PHOTOCELL',
      createdBy: u1.id,
    });
    await insertTimeTrialRound(ds, {
      blockId: autoBlock.id,
      athleteId: a1.id,
      roundNumber: 1,
      timeMs: 3050,
      visibility: 'PRIVATE',
      recordedAt: new Date('2026-04-07T14:00:00.000Z'),
      recordedBy: u1.id,
    });

    // Revoked a3 & Male a4 rounds in Club C
    await insertTimeTrialRound(ds, {
      blockId: clubCBlock.id,
      athleteId: a3.id,
      roundNumber: 1,
      timeMs: 3010,
      recordedAt: new Date('2026-04-05T14:00:00.000Z'),
      recordedBy: staff.id,
    });
    await insertTimeTrialRound(ds, {
      blockId: clubCBlock.id,
      athleteId: a4.id,
      roundNumber: 1,
      timeMs: 2980,
      recordedAt: new Date('2026-04-05T14:00:00.000Z'),
      recordedBy: staff.id,
    });

    // INT-AN-04: Club C leaderboard (FEMALE + Junior) -> a2 (3190, rank 1), a1 (3210, rank 2; ignores a1's 3140 from ClubOther and 3050 PRIVATE)
    const clubLeaderboard = await repo.getOrganizationLeaderboard({
      organizationId: clubC.id,
      organizationType: OrganizationType.CLUB,
      trackId: CALI_TRACK_ID,
      testTypeId: HOLESHOT_TYPE_ID,
      gender: Gender.FEMALE,
      category: 'Junior',
      timingMethod: TimingMethod.PHOTOCELL,
      from: new Date('2026-04-01T00:00:00.000Z'),
      to: new Date('2026-04-10T00:00:00.000Z'),
      limit: 50,
      offset: 0,
    });
    expect(clubLeaderboard.total).toBe(2);
    expect(
      clubLeaderboard.items.map((e) => ({
        rank: e.rank,
        athleteId: e.athleteId,
        bestTimeMs: e.bestTimeMs,
      })),
    ).toEqual([
      { rank: 1, athleteId: a2.id, bestTimeMs: 3190 },
      { rank: 2, athleteId: a1.id, bestTimeMs: 3210 },
    ]);

    // INT-AN-05: Selection S leaderboard -> sees ORGANIZATION rounds from ANY club (a1's 3140 beats a2's 3190; still excludes a1's 3050 PRIVATE!)
    const selectionLeaderboard = await repo.getOrganizationLeaderboard({
      organizationId: selectionS.id,
      organizationType: OrganizationType.SELECTION,
      trackId: CALI_TRACK_ID,
      testTypeId: HOLESHOT_TYPE_ID,
      limit: 50,
      offset: 0,
    });
    expect(selectionLeaderboard.total).toBe(2);
    expect(
      selectionLeaderboard.items.map((e) => ({
        rank: e.rank,
        athleteId: e.athleteId,
        bestTimeMs: e.bestTimeMs,
      })),
    ).toEqual([
      { rank: 1, athleteId: a1.id, bestTimeMs: 3140 },
      { rank: 2, athleteId: a2.id, bestTimeMs: 3190 },
    ]);

    const emptyLeaderboard = await repo.getOrganizationLeaderboard({
      organizationId: selectionS.id,
      organizationType: OrganizationType.SELECTION,
      trackId: MEDELLIN_TRACK_ID,
      testTypeId: FULL_LAP_TYPE_ID,
      limit: 50,
      offset: 0,
    });
    expect(emptyLeaderboard).toEqual({ items: [], total: 0 });
  });

  it('[INT-AN-06] should aggregate athlete dashboard window sRPE, D14 attendance counts, valid rounds and recent PRs accurately alongside physical relative strength', async () => {
    const coach = await insertUser(ds);
    const athleteUser = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: athleteUser.id });
    const club = await insertOrganization(ds, { createdBy: coach.id });

    // Empty athlete metrics baseline
    const emptyMetrics = await repo.getAthleteDashboardMetrics({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: true,
        allOrigins: true,
        originOrganizationIds: [],
      },
      windowStart: new Date('2026-04-01T00:00:00.000Z'),
      windowEnd: new Date('2026-04-30T23:59:59.000Z'),
    });
    expect(emptyMetrics.trainingLoad).toEqual({
      totalSrpeLoad: 0,
      averageRpeFatigue: null,
      presentSessionsCount: 0,
    });

    // 2 PRESENT sessions (60m * rpe 8 = 480; 90m * rpe 6 = 540 -> totalSrpeLoad = 1020, avgRpe = 7), 1 ABSENT, 1 INJURED, 1 CANCELLED (ignored)
    const s1 = await insertTrainingSession(ds, {
      organizationId: club.id,
      trackId: CALI_TRACK_ID,
      durationMinutes: 60,
      scheduledAt: new Date('2026-04-05T15:00:00.000Z'),
      createdBy: coach.id,
    });
    const s2 = await insertTrainingSession(ds, {
      organizationId: club.id,
      trackId: CALI_TRACK_ID,
      durationMinutes: 90,
      scheduledAt: new Date('2026-04-08T15:00:00.000Z'),
      createdBy: coach.id,
    });
    const s3 = await insertTrainingSession(ds, {
      organizationId: club.id,
      durationMinutes: 60,
      scheduledAt: new Date('2026-04-10T15:00:00.000Z'),
      createdBy: coach.id,
    });
    const s4 = await insertTrainingSession(ds, {
      organizationId: club.id,
      durationMinutes: 60,
      scheduledAt: new Date('2026-04-12T15:00:00.000Z'),
      createdBy: coach.id,
    });
    const sCancelled = await insertTrainingSession(ds, {
      organizationId: club.id,
      status: 'CANCELLED',
      scheduledAt: new Date('2026-04-14T15:00:00.000Z'),
      createdBy: coach.id,
    });

    await insertSessionAttendance(ds, {
      sessionId: s1.id,
      athleteId: athlete.id,
      actualStatus: 'PRESENT',
      rpeFatigue: 8,
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: s2.id,
      athleteId: athlete.id,
      actualStatus: 'PRESENT',
      rpeFatigue: 6,
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: s3.id,
      athleteId: athlete.id,
      actualStatus: 'ABSENT',
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: s4.id,
      athleteId: athlete.id,
      actualStatus: 'INJURED',
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: sCancelled.id,
      athleteId: athlete.id,
      actualStatus: 'ABSENT',
      confirmedBy: coach.id,
    });

    const block = await insertTimeTrialBlock(ds, {
      sessionId: s1.id,
      testTypeId: HOLESHOT_TYPE_ID,
      createdBy: coach.id,
    });
    await insertTimeTrialRound(ds, {
      blockId: block.id,
      athleteId: athlete.id,
      roundNumber: 1,
      timeMs: 3170,
      recordedAt: new Date('2026-04-05T15:20:00.000Z'),
      recordedBy: coach.id,
    });

    await insertBodyMeasurement(ds, {
      athleteId: athlete.id,
      weightKg: 70,
      recordedAt: '2026-04-04',
      recordedBy: athleteUser.id,
    });
    await insertOneRmRecord(ds, {
      athleteId: athlete.id,
      exerciseId: BACK_SQUAT_ID,
      weightKg: 147,
      isVerified: true,
      recordedAt: '2026-04-06',
      recordedBy: coach.id,
    });

    const metrics = await repo.getAthleteDashboardMetrics({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: false,
        allOrigins: false,
        originOrganizationIds: [club.id],
      },
      windowStart: new Date('2026-04-01T00:00:00.000Z'),
      windowEnd: new Date('2026-04-30T23:59:59.000Z'),
    });

    expect(metrics.attendanceCounts).toEqual({
      presentCount: 2,
      absentCount: 1,
      injuredCount: 1,
      excusedCount: 0,
    });
    expect(
      new AttendanceRateCalculatorService().computeAttendanceRatePct(
        metrics.attendanceCounts,
      ),
    ).toBe(66.67);
    expect(metrics.trainingLoad).toEqual({
      totalSrpeLoad: 1020,
      averageRpeFatigue: 7,
      presentSessionsCount: 2,
    });
    expect(metrics.validRoundsInWindowCount).toBe(1);
    expect(metrics.recentPersonalRecords).toHaveLength(1);

    const selectionViewMetrics = await repo.getAthleteDashboardMetrics({
      athleteId: athlete.id,
      visibilityScope: {
        includePrivate: false,
        allOrigins: true,
        originOrganizationIds: [],
      },
      windowStart: new Date('2026-04-01T00:00:00.000Z'),
      windowEnd: new Date('2026-04-30T23:59:59.000Z'),
    });
    expect(selectionViewMetrics.attendanceCounts.presentCount).toBe(2);

    const tem = new TransactionalEntityManager(ds);
    const bodyRepo = new TypeOrmBodyMeasurementRepository(tem);
    const oneRmRepo = new TypeOrmOneRmRecordRepository(tem);
    const latestOneRms = await oneRmRepo.findLatestPerExercise(athlete.id);
    const latestBody = await bodyRepo.findLatestOnOrBefore(
      athlete.id,
      latestOneRms[0]!.recordedAt,
    );
    expect(
      new RelativeStrengthCalculatorService().computeRelativeStrength(
        latestOneRms[0]!.weightKg,
        latestBody?.weightKg ?? null,
      ),
    ).toBe(2.1);
  });

  it('[INT-AN-07] should compute coach dashboard metrics and 7-day fatigue alerts (rpe >= 8 on latest PRESENT session, excluding rpe = 7, >7-day-old and recovered athletes)', async () => {
    const coach = await insertUser(ds);
    const club = await insertOrganization(ds, {
      name: 'Club Élite',
      type: 'CLUB',
      createdBy: coach.id,
    });
    const selection = await insertOrganization(ds, {
      name: 'Selección Élite',
      type: 'SELECTION',
      createdBy: coach.id,
    });

    // Athlete A: latest PRESENT session 2 days ago with rpe = 9 -> ALERT!
    const uAlert = await insertUser(ds, { firstName: 'Andrés', lastName: 'Jiménez' });
    const aAlert = await insertAthleteProfile(ds, { userId: uAlert.id });

    // Athlete B: latest PRESENT session 2 days ago with rpe = 7 -> NO alert
    const uModerate = await insertUser(ds, { firstName: 'Laura', lastName: 'Pajón' });
    const aModerate = await insertAthleteProfile(ds, { userId: uModerate.id });

    // Athlete C: latest PRESENT session 10 days ago with rpe = 10 -> NO alert (> 7 days)
    const uOld = await insertUser(ds, { firstName: 'Diego', lastName: 'Arboleda' });
    const aOld = await insertAthleteProfile(ds, { userId: uOld.id });

    // Athlete D: rpe = 9 five days ago, THEN rpe = 5 one day ago -> NO alert (recovered!)
    const uRecovered = await insertUser(ds, { firstName: 'Sofía', lastName: 'Arenas' });
    const aRecovered = await insertAthleteProfile(ds, { userId: uRecovered.id });

    for (const u of [uAlert, uModerate, uOld, uRecovered]) {
      await insertMembership(ds, {
        userId: u.id,
        organizationId: club.id,
        role: 'ATHLETE',
        status: 'ACTIVE',
      });
      await insertMembership(ds, {
        userId: u.id,
        organizationId: selection.id,
        role: 'ATHLETE',
        status: 'ACTIVE',
      });
    }

    const windowEnd = new Date('2026-04-15T23:59:59.000Z');
    const windowStart = new Date('2026-03-16T00:00:00.000Z');
    const fatigueAlertSince = new Date('2026-04-08T23:59:59.000Z'); // 7 days before windowEnd

    const sOld10Days = await insertTrainingSession(ds, {
      organizationId: club.id,
      title: 'Sesión Hace 10 Días',
      scheduledAt: new Date('2026-04-05T14:00:00.000Z'),
      createdBy: coach.id,
    });
    const s5DaysAgo = await insertTrainingSession(ds, {
      organizationId: club.id,
      title: 'Sesión Hace 5 Días',
      scheduledAt: new Date('2026-04-10T14:00:00.000Z'),
      createdBy: coach.id,
    });
    const s2DaysAgo = await insertTrainingSession(ds, {
      organizationId: club.id,
      trackId: CALI_TRACK_ID,
      title: 'Sesión Potencia Hace 2 Días',
      scheduledAt: new Date('2026-04-13T14:00:00.000Z'),
      createdBy: coach.id,
    });
    const s1DayAgo = await insertTrainingSession(ds, {
      organizationId: club.id,
      title: 'Sesión Técnica Hace 1 Día',
      scheduledAt: new Date('2026-04-14T14:00:00.000Z'),
      createdBy: coach.id,
    });

    await insertSessionAttendance(ds, {
      sessionId: sOld10Days.id,
      athleteId: aOld.id,
      actualStatus: 'PRESENT',
      rpeFatigue: 10,
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: s5DaysAgo.id,
      athleteId: aRecovered.id,
      actualStatus: 'PRESENT',
      rpeFatigue: 9,
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: s1DayAgo.id,
      athleteId: aRecovered.id,
      actualStatus: 'PRESENT',
      rpeFatigue: 5,
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: s2DaysAgo.id,
      athleteId: aAlert.id,
      actualStatus: 'PRESENT',
      rpeFatigue: 9,
      confirmedBy: coach.id,
    });
    await insertSessionAttendance(ds, {
      sessionId: s2DaysAgo.id,
      athleteId: aModerate.id,
      actualStatus: 'PRESENT',
      rpeFatigue: 7,
      confirmedBy: coach.id,
    });

    const block = await insertTimeTrialBlock(ds, {
      sessionId: s2DaysAgo.id,
      testTypeId: HOLESHOT_TYPE_ID,
      createdBy: coach.id,
    });
    await insertTimeTrialRound(ds, {
      blockId: block.id,
      athleteId: aAlert.id,
      roundNumber: 1,
      timeMs: 3160,
      recordedAt: new Date('2026-04-13T14:30:00.000Z'),
      recordedBy: coach.id,
    });

    const clubMetrics = await repo.getCoachDashboardMetrics({
      organizationId: club.id,
      organizationType: OrganizationType.CLUB,
      windowStart,
      windowEnd,
      fatigueAlertSince,
    });

    expect(clubMetrics.activeAthletesCount).toBe(4);
    expect(clubMetrics.sessionsInWindowCount).toBe(4);
    expect(clubMetrics.attendanceCounts.presentCount).toBe(5);
    expect(clubMetrics.validRoundsInWindowCount).toBe(1);
    expect(clubMetrics.recentGroupPersonalRecords).toHaveLength(1);
    expect(clubMetrics.fatigueAlerts).toEqual([
      expect.objectContaining({
        athleteId: aAlert.id,
        fullName: 'Andrés Jiménez',
        sessionId: s2DaysAgo.id,
        rpeFatigue: 9,
      }),
    ]);

    // Also verify SELECTION coach metrics aggregating Club C rounds & fatigue alerts
    const selectionMetrics = await repo.getCoachDashboardMetrics({
      organizationId: selection.id,
      organizationType: OrganizationType.SELECTION,
      windowStart,
      windowEnd,
      fatigueAlertSince,
    });
    expect(selectionMetrics.activeAthletesCount).toBe(4);
    expect(selectionMetrics.validRoundsInWindowCount).toBe(1);
    expect(selectionMetrics.fatigueAlerts).toHaveLength(1);
    expect(selectionMetrics.fatigueAlerts[0]?.athleteId).toBe(aAlert.id);
  });
});
