import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

const CALI_TRACK_ID = '20000000-0000-4000-8000-000000000001';
const HOLESHOT_TEST_TYPE_ID = '30000000-0000-4000-8000-000000000002';
const MAXXIS_TORCH_20_175 = '10000000-0000-4000-8000-000000000006';
const BACK_SQUAT_ID = '40000000-0000-4000-8000-000000000001';

describe('Analytics Module — Evolution, PRs, Recovery, Leaderboards & Dashboards (E2E)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    dataSource = ctx.moduleRef.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await cleanDatabase(dataSource);
    }
    if (app) {
      await app.close();
    }
  });

  it('[E2E-AN-01..05] should deliver evolution, PRs with bike_snapshot, recovery transitions, SELECTION > CLUB leaderboards, dashboards and RBAC rejections', async () => {
    const now = Date.now();
    const twoDaysAgoIso = new Date(now - 2 * 86_400_000).toISOString();
    const oneDayAgoIso = new Date(now - 1 * 86_400_000).toISOString();
    const threeDaysAgoDate = new Date(now - 3 * 86_400_000).toISOString().slice(0, 10);
    const twoDaysAgoDate = twoDaysAgoIso.slice(0, 10);

    const clubCoach = await registerUser(app, {
      email: 'coach.cluba.an@bmx.co',
      createAthleteProfile: false,
    });
    const selectionCoach = await registerUser(app, {
      email: 'coach.sel.an@bmx.co',
      createAthleteProfile: false,
    });
    const rivalClubCoach = await registerUser(app, {
      email: 'coach.clubb.an@bmx.co',
      createAthleteProfile: false,
    });
    const athlete = await registerUser(app, {
      email: 'athlete.an@bmx.co',
      firstName: 'Mariana',
      lastName: 'Pajón',
      createAthleteProfile: true,
    });
    const athleteId = athlete.athleteProfileId as string;

    await request(app.getHttpServer())
      .patch('/api/v1/athlete-profiles/me')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({ gender: 'FEMALE', category: 'Elite Women' })
      .expect(200);

    const clubARes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({ name: 'Club BMX Antioquia', type: 'CLUB', city: 'Medellín' })
      .expect(201);
    const clubAId = clubARes.body.id as string;

    const selectionRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .send({ name: 'Selección Colombia', type: 'SELECTION', city: 'Bogotá' })
      .expect(201);
    const selectionId = selectionRes.body.id as string;

    await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${rivalClubCoach.accessToken}`)
      .send({ name: 'Club BMX Rival B', type: 'CLUB', city: 'Cali' })
      .expect(201);

    // Athlete joins Club A and Selection
    for (const [orgId, staffToken] of [
      [clubAId, clubCoach.accessToken],
      [selectionId, selectionCoach.accessToken],
    ] as const) {
      const inv = await request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgId}/invitations`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ invitedEmail: athlete.email, targetRole: 'ATHLETE' })
        .expect(201);
      await request(app.getHttpServer())
        .post(`/api/v1/invitations/${inv.body.invitation.id as string}/accept`)
        .set('Authorization', `Bearer ${athlete.accessToken}`)
        .expect(200);
    }

    // Athlete configures primary bike (44x16)
    await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        name: 'Meybo Holeshot 44x16',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_175,
      })
      .expect(201);

    // Club A session (60 min) -> attendance PRESENT + RPE 9 (sRPE = 540, triggers >= 8 fatigue alert)
    const clubSessionRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        organizationId: clubAId,
        trackId: CALI_TRACK_ID,
        title: 'Control Holeshot Cali',
        sessionType: 'TIME_TRIAL',
        scheduledAt: twoDaysAgoIso,
        durationMinutes: 60,
      })
      .expect(201);
    const clubSessionId = clubSessionRes.body.id as string;

    await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${clubSessionId}/attendances`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        items: [{ athleteId, actualStatus: 'PRESENT' }],
      })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${clubSessionId}/attendances/me/fatigue`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({ rpeFatigue: 9, athleteNotes: 'Alta exigencia en partidor' })
      .expect(200);

    // Record 1 block with 3 valid rounds (3200, 3150, 3210) + 1 invalid round (2950)
    const blockRes = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/sessions/${clubSessionId}/blocks`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        testTypeId: HOLESHOT_TEST_TYPE_ID,
        trackCondition: 'DRY',
        timingMethod: 'PHOTOCELL',
      })
      .expect(201);
    const blockId = blockRes.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId,
        roundNumber: 1,
        timeMs: 3200,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    const bestValidRound = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId,
        roundNumber: 2,
        timeMs: 3150,
        restSeconds: 180,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId,
        roundNumber: 3,
        timeMs: 3210,
        restSeconds: 60,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    const toInvalidate = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId,
        roundNumber: 4,
        timeMs: 2950,
        restSeconds: 200,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/timetrials/rounds/${toInvalidate.body.id as string}`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({ isValid: false, invalidationReason: 'Falla de sensor' })
      .expect(200);

    // Also record 1 faster PRIVATE autonomous round (3080 ms) -> must be excluded from leaderboards
    const autoSessionRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        trackId: CALI_TRACK_ID,
        title: 'Práctica Privada',
        sessionType: 'TIME_TRIAL',
        scheduledAt: oneDayAgoIso,
        durationMinutes: 45,
      })
      .expect(201);

    const autoBlockRes = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/sessions/${autoSessionRes.body.id as string}/blocks`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        testTypeId: HOLESHOT_TEST_TYPE_ID,
        trackCondition: 'DRY',
        timingMethod: 'PHOTOCELL',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${autoBlockRes.body.id as string}/rounds`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        athleteId,
        roundNumber: 1,
        timeMs: 3080,
        recordedAt: oneDayAgoIso,
      })
      .expect(201);

    // Physical data: 70 kg -> 140 kg Back Squat (relativeStrengthRatio = 2)
    await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athleteId}/body-measurements`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({ weightKg: 70, recordedAt: threeDaysAgoDate })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athleteId}/one-rms`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        exerciseId: BACK_SQUAT_ID,
        weightKg: 140,
        measurementMethod: 'ENCODER',
        recordedAt: twoDaysAgoDate,
      })
      .expect(201);

    // E2E-AN-01: Evolution, PRs & Recovery (viewed by Club Coach -> sees 3 ORGANIZATION valid rounds, PR = 3150 with bike_snapshot, 2 transitions)
    const clubEvolution = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athleteId}/evolution`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(clubEvolution.body).toHaveLength(3);

    const clubPrs = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athleteId}/prs`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(clubPrs.body).toHaveLength(1);
    expect(clubPrs.body[0]).toMatchObject({
      roundId: bestValidRound.body.id,
      timeMs: 3150,
      bikeSnapshot: expect.objectContaining({
        chainringTeeth: 44,
        rearCogTeeth: 16,
      }),
    });

    const recoveryRes = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athleteId}/blocks/${blockId}/recovery`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(recoveryRes.body.roundsCount).toBe(3);
    expect(recoveryRes.body.transitions).toHaveLength(2);
    expect(recoveryRes.body.bestRestBucket).toBe('120-239s');

    // E2E-AN-02: Club Leaderboard & Selection Leaderboard (Selection aggregates Club A's 3150; both exclude PRIVATE 3080 & invalid 2950)
    const lbQuery = `trackId=${CALI_TRACK_ID}&testTypeId=${HOLESHOT_TEST_TYPE_ID}&gender=FEMALE&category=Elite%20Women`;
    const clubLb = await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${clubAId}/leaderboard?${lbQuery}`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(200);
    expect(clubLb.body.total).toBe(1);
    expect(clubLb.body.items[0]).toMatchObject({
      rank: 1,
      athleteId,
      bestTimeMs: 3150,
    });

    const selectionLb = await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${selectionId}/leaderboard?${lbQuery}`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(selectionLb.body.total).toBe(1);
    expect(selectionLb.body.items[0]).toMatchObject({
      rank: 1,
      athleteId,
      bestTimeMs: 3150,
    });

    // E2E-AN-03: Athlete Dashboard & Coach Dashboard
    const athleteDashboard = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athleteId}/dashboard?days=30`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(athleteDashboard.body).toMatchObject({
      athleteId,
      attendanceRatePct: 100,
      trainingLoad: {
        totalSrpeLoad: 540,
        averageRpeFatigue: 9,
        presentSessionsCount: 1,
      },
      validRoundsInWindowCount: 3,
      latestBodyWeight: { weightKg: 70 },
    });
    expect(athleteDashboard.body.latestOneRms[0]).toMatchObject({
      exerciseId: BACK_SQUAT_ID,
      relativeStrengthRatio: 2,
      isVerified: true,
    });

    const coachDashboard = await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${clubAId}/coach-dashboard?days=30`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(coachDashboard.body).toMatchObject({
      organizationId: clubAId,
      activeAthletesCount: 1,
      sessionsInWindowCount: 1,
      groupAttendanceRatePct: 100,
      validRoundsInWindowCount: 3,
    });
    expect(coachDashboard.body.fatigueAlerts).toEqual([
      expect.objectContaining({
        athleteId,
        rpeFatigue: 9,
      }),
    ]);

    // E2E-AN-04: Athlete attempts GET /analytics/organizations/:id/coach-dashboard -> 403 INSUFFICIENT_ORG_ROLE
    const athleteCoachDashDenied = await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${clubAId}/coach-dashboard`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(403);
    expect(athleteCoachDashDenied.body.code).toBe('INSUFFICIENT_ORG_ROLE');

    // E2E-AN-05: Rival Club B Coach attempts evolution/PRs/dashboard of Club A athlete -> 403 ATHLETE_ACCESS_DENIED
    for (const subPath of ['evolution', 'prs', 'dashboard']) {
      const denied = await request(app.getHttpServer())
        .get(`/api/v1/analytics/athletes/${athleteId}/${subPath}`)
        .set('Authorization', `Bearer ${rivalClubCoach.accessToken}`)
        .expect(403);
      expect(denied.body.code).toBe('ATHLETE_ACCESS_DENIED');
    }
  });
});
