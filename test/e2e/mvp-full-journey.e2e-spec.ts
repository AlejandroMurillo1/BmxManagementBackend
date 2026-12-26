import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../utils/auth.helper';
import { createTestApp } from '../utils/create-test-app';
import { cleanDatabase } from '../utils/db-cleaner';

const CALI_TRACK_ID = '20000000-0000-4000-8000-000000000001';
const HOLESHOT_TEST_TYPE_ID = '30000000-0000-4000-8000-000000000002';
const MAXXIS_TORCH_20_175 = '10000000-0000-4000-8000-000000000006';
const BACK_SQUAT_ID = '40000000-0000-4000-8000-000000000001';
const DEADLIFT_ID = '40000000-0000-4000-8000-000000000002';

describe('Holeshot MVP — Full Cross-Module End-to-End Acceptance Suite', () => {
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

  it('[E2E-MVP-01] [E2E-MVP-02] should execute the complete multi-org BMX lifecycle across iam, equipment, training, timetrials, physical and analytics, then enforce immediate access cut upon coach revocation', async () => {
    const now = Date.now();
    const cycleStartDate = new Date(now - 10 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const cycleEndDate = new Date(now + 30 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const threeDaysAgoDate = new Date(now - 3 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const twoDaysAgoIso = new Date(now - 2 * 86_400_000).toISOString();
    const twoDaysAgoDate = twoDaysAgoIso.slice(0, 10);

    // 1. IAM: Register President, Club Coach, Selection Coach, and 2 Athletes
    const clubPresident = await registerUser(app, {
      email: 'president.mvp@bmx.co',
      firstName: 'Jorge',
      lastName: 'Wilson',
      createAthleteProfile: false,
    });
    const clubCoach = await registerUser(app, {
      email: 'coach.club.mvp@bmx.co',
      firstName: 'Germán',
      lastName: 'Medina',
      createAthleteProfile: false,
    });
    const selectionCoach = await registerUser(app, {
      email: 'coach.sel.mvp@bmx.co',
      firstName: 'Fabio',
      lastName: 'Peña',
      createAthleteProfile: false,
    });
    const athlete1 = await registerUser(app, {
      email: 'carlos.ramirez.mvp@bmx.co',
      firstName: 'Carlos',
      lastName: 'Ramírez',
      createAthleteProfile: true,
    });
    const athlete2 = await registerUser(app, {
      email: 'diego.arboleda.mvp@bmx.co',
      firstName: 'Diego',
      lastName: 'Arboleda',
      createAthleteProfile: true,
    });
    const athlete1Id = athlete1.athleteProfileId as string;
    const athlete2Id = athlete2.athleteProfileId as string;

    for (const rider of [athlete1, athlete2]) {
      await request(app.getHttpServer())
        .patch('/api/v1/athlete-profiles/me')
        .set('Authorization', `Bearer ${rider.accessToken}`)
        .send({ gender: 'MALE', category: 'Elite Men' })
        .expect(200);
    }

    // Create Club & Selection
    const clubRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${clubPresident.accessToken}`)
      .send({ name: 'Club BMX Valle', type: 'CLUB', city: 'Cali' })
      .expect(201);
    const clubId = clubRes.body.id as string;

    const selectionRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .send({ name: 'Selección Colombia Élite', type: 'SELECTION', city: 'Bogotá' })
      .expect(201);
    const selectionId = selectionRes.body.id as string;

    // President invites Club Coach; Club Coach invites Athlete 1 & Athlete 2; Selection invites Athlete 1
    const coachInv = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${clubId}/invitations`)
      .set('Authorization', `Bearer ${clubPresident.accessToken}`)
      .send({ invitedEmail: clubCoach.email, targetRole: 'COACH' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${coachInv.body.invitation.id as string}/accept`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);

    for (const rider of [athlete1, athlete2]) {
      const inv = await request(app.getHttpServer())
        .post(`/api/v1/organizations/${clubId}/invitations`)
        .set('Authorization', `Bearer ${clubCoach.accessToken}`)
        .send({ invitedEmail: rider.email, targetRole: 'ATHLETE' })
        .expect(201);
      await request(app.getHttpServer())
        .post(`/api/v1/invitations/${inv.body.invitation.id as string}/accept`)
        .set('Authorization', `Bearer ${rider.accessToken}`)
        .expect(200);
    }

    const selInv = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${selectionId}/invitations`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .send({ invitedEmail: athlete1.email, targetRole: 'ATHLETE' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${selInv.body.invitation.id as string}/accept`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .expect(200);

    // 2. EQUIPMENT: Athletes create primary bikes and verify deterministic gearing
    const bike1Res = await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({
        name: 'GW Carbon Pro 44x16',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_175,
        defaultPsiFront: 85,
        defaultPsiRear: 90,
      })
      .expect(201);
    const bike1Id = bike1Res.body.id as string;
    expect(bike1Res.body.computedGearing).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });

    await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${athlete2.accessToken}`)
      .send({
        name: 'Meybo HSX 43x16',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 43,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_175,
      })
      .expect(201);

    // 3. TRAINING: Create cycle + session at Cali track -> RSVP -> Confirm roll-call -> Report sRPE fatigue
    const cycleRes = await request(app.getHttpServer())
      .post('/api/v1/training/cycles')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        organizationId: clubId,
        name: 'Macrociclo Copa Mundo',
        startDate: cycleStartDate,
        endDate: cycleEndDate,
      })
      .expect(201);

    const sessionRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        organizationId: clubId,
        cycleId: cycleRes.body.id,
        trackId: CALI_TRACK_ID,
        title: 'Toma Oficial Holeshot Cali',
        sessionType: 'TIME_TRIAL',
        scheduledAt: twoDaysAgoIso,
        durationMinutes: 60,
      })
      .expect(201);
    const sessionId = sessionRes.body.id as string;

    await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/rsvp`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({ rsvpStatus: 'GOING' })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        items: [
          { athleteId: athlete1Id, actualStatus: 'PRESENT' },
          { athleteId: athlete2Id, actualStatus: 'PRESENT' },
        ],
      })
      .expect(200);

    const fatigueRes = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/fatigue`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({ rpeFatigue: 8, athleteNotes: 'Sensaciones explosivas' })
      .expect(200);
    expect(fatigueRes.body.srpe).toBe(480);

    // 4. TIMETRIALS: Create block, record rounds, mutate bike chainring, invalidate 1 round
    const blockRes = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/sessions/${sessionId}/blocks`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        testTypeId: HOLESHOT_TEST_TYPE_ID,
        trackCondition: 'DRY',
        timingMethod: 'PHOTOCELL',
      })
      .expect(201);
    const blockId = blockRes.body.id as string;

    const r1Invalid = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId: athlete1Id,
        roundNumber: 1,
        timeMs: 2980,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId: athlete1Id,
        roundNumber: 2,
        timeMs: 3190,
        restSeconds: 180,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    const r3Pr = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId: athlete1Id,
        roundNumber: 3,
        timeMs: 3140,
        restSeconds: 240,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId: athlete2Id,
        roundNumber: 1,
        timeMs: 3220,
        recordedAt: twoDaysAgoIso,
      })
      .expect(201);

    // Athlete 1 changes chainring from 44 -> 46 AFTER rounds were recorded
    const updatedBikeRes = await request(app.getHttpServer())
      .patch(`/api/v1/equipment/bike-setups/${bike1Id}`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({ chainringTeeth: 46 })
      .expect(200);
    expect(updatedBikeRes.body.chainringTeeth).toBe(46);

    // Invalidate round 1 (2980 ms)
    await request(app.getHttpServer())
      .patch(`/api/v1/timetrials/rounds/${r1Invalid.body.id as string}`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({ isValid: false, invalidationReason: 'Cruce prematuro fotocelda' })
      .expect(200);

    // 5. PHYSICAL: Record body weight (70 kg), self 1RM (unverified) & coach 1RM (verified)
    await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athlete1Id}/body-measurements`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({ weightKg: 70, heightCm: 178, recordedAt: threeDaysAgoDate })
      .expect(201);

    const selfOneRm = await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athlete1Id}/one-rms`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({
        exerciseId: BACK_SQUAT_ID,
        weightKg: 133,
        measurementMethod: 'DIRECT_TEST',
        recordedAt: twoDaysAgoDate,
      })
      .expect(201);
    expect(selfOneRm.body).toMatchObject({
      isVerified: false,
      relativeStrengthRatio: 1.9,
    });

    const coachOneRm = await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athlete1Id}/one-rms`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        exerciseId: DEADLIFT_ID,
        weightKg: 168,
        measurementMethod: 'ENCODER',
        recordedAt: twoDaysAgoDate,
      })
      .expect(201);
    expect(coachOneRm.body).toMatchObject({
      isVerified: true,
      relativeStrengthRatio: 2.4,
    });

    // 6. ANALYTICS: Verify evolution, PRs (frozen 44T snapshot, excludes invalidated 2980), recovery, Club & Selection leaderboards, and both dashboards
    const prsRes = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athlete1Id}/prs`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(prsRes.body).toHaveLength(1);
    expect(prsRes.body[0]).toMatchObject({
      roundId: r3Pr.body.id,
      timeMs: 3140,
      bikeSnapshot: expect.objectContaining({
        chainringTeeth: 44,
        computedGearing: { rolloutM: 4.28, gearInches: 53.57, gainRatio: 3.89 },
      }),
    });

    const recoveryRes = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athlete1Id}/blocks/${blockId}/recovery`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(recoveryRes.body.roundsCount).toBe(2); // r2 (3190) -> r3 (3140), r1 excluded
    expect(recoveryRes.body.avgDeltaMs).toBe(-50);
    expect(recoveryRes.body.bestRestBucket).toBe('240-359s');

    const lbQuery = `trackId=${CALI_TRACK_ID}&testTypeId=${HOLESHOT_TEST_TYPE_ID}`;
    const clubLb = await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${clubId}/leaderboard?${lbQuery}`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(clubLb.body.total).toBe(2);
    expect(clubLb.body.items[0]).toMatchObject({
      rank: 1,
      athleteId: athlete1Id,
      bestTimeMs: 3140,
    });
    expect(clubLb.body.items[1]).toMatchObject({
      rank: 2,
      athleteId: athlete2Id,
      bestTimeMs: 3220,
    });

    const selectionLb = await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${selectionId}/leaderboard?${lbQuery}`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(selectionLb.body.total).toBe(1);
    expect(selectionLb.body.items[0]).toMatchObject({
      rank: 1,
      athleteId: athlete1Id,
      bestTimeMs: 3140,
    });

    const athleteDash = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athlete1Id}/dashboard`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .expect(200);
    expect(athleteDash.body.attendanceRatePct).toBe(100);
    expect(athleteDash.body.trainingLoad.totalSrpeLoad).toBe(480);
    expect(athleteDash.body.latestOneRms).toHaveLength(2);

    const coachDash = await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${clubId}/coach-dashboard`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(coachDash.body.activeAthletesCount).toBe(2);
    expect(coachDash.body.fatigueAlerts).toHaveLength(1);
    expect(coachDash.body.fatigueAlerts[0].athleteId).toBe(athlete1Id);

    // E2E-MVP-02: Revoke Club Coach membership -> immediate 403 cut while Athlete 1 history remains intact
    const membersRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${clubId}/members?role=COACH`)
      .set('Authorization', `Bearer ${clubPresident.accessToken}`)
      .expect(200);
    const coachMember = (
      membersRes.body.items as Array<{ membershipId: string; userId: string }>
    ).find((m) => m.userId === clubCoach.userId);
    expect(coachMember).toBeDefined();

    await request(app.getHttpServer())
      .post(
        `/api/v1/organizations/${clubId}/memberships/${coachMember!.membershipId}/revoke`,
      )
      .set('Authorization', `Bearer ${clubPresident.accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/analytics/organizations/${clubId}/coach-dashboard`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athlete1Id}/dashboard`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(403);

    // Athlete 1 & Selection Coach still retain full intact history
    const intactDash = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${athlete1Id}/dashboard`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(intactDash.body.validRoundsInWindowCount).toBe(2);
    expect(intactDash.body.latestOneRms).toHaveLength(2);
  });

  it('[E2E-MVP-03] should allow an autonomous athlete (0 organizations) to execute a complete PRIVATE lifecycle shielded from all other users', async () => {
    const now = Date.now();
    const yesterdayIso = new Date(now - 86_400_000).toISOString();
    const yesterdayDate = yesterdayIso.slice(0, 10);

    const soloAthlete = await registerUser(app, {
      email: 'solo.autonomous@bmx.co',
      firstName: 'Vicente',
      lastName: 'Pinto',
      createAthleteProfile: true,
    });
    const outsider = await registerUser(app, {
      email: 'outsider.user@bmx.co',
      createAthleteProfile: true,
    });
    const soloAthleteId = soloAthlete.athleteProfileId as string;

    await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        name: 'Chase Element Solo',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_175,
      })
      .expect(201);

    const autoSessionRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        trackId: CALI_TRACK_ID,
        title: 'Sesión Autónoma Privada',
        sessionType: 'TIME_TRIAL',
        scheduledAt: yesterdayIso,
        durationMinutes: 50,
      })
      .expect(201);
    const autoSessionId = autoSessionRes.body.id as string;

    await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${autoSessionId}/attendances/me/fatigue`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({ rpeFatigue: 7 })
      .expect(200);

    const autoBlockRes = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/sessions/${autoSessionId}/blocks`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        testTypeId: HOLESHOT_TEST_TYPE_ID,
        trackCondition: 'DRY',
        timingMethod: 'MANUAL_STOPWATCH',
      })
      .expect(201);
    const autoBlockId = autoBlockRes.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${autoBlockId}/rounds`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        athleteId: soloAthleteId,
        roundNumber: 1,
        timeMs: 3240,
        recordedAt: yesterdayIso,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${autoBlockId}/rounds`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        athleteId: soloAthleteId,
        roundNumber: 2,
        timeMs: 3170,
        restSeconds: 180,
        recordedAt: yesterdayIso,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${soloAthleteId}/body-measurements`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({ weightKg: 68, recordedAt: yesterdayDate })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${soloAthleteId}/one-rms`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        exerciseId: BACK_SQUAT_ID,
        weightKg: 136,
        measurementMethod: 'DIRECT_TEST',
        recordedAt: yesterdayDate,
      })
      .expect(201);

    const ownEvo = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${soloAthleteId}/evolution`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .expect(200);
    expect(ownEvo.body).toHaveLength(2);

    const ownPrs = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${soloAthleteId}/prs`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .expect(200);
    expect(ownPrs.body[0].timeMs).toBe(3170);

    const ownDash = await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${soloAthleteId}/dashboard`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .expect(200);
    expect(ownDash.body).toMatchObject({
      athleteId: soloAthleteId,
      attendanceRatePct: 100,
      trainingLoad: { totalSrpeLoad: 350, averageRpeFatigue: 7 },
      validRoundsInWindowCount: 2,
    });
    expect(ownDash.body.latestOneRms[0].relativeStrengthRatio).toBe(2);

    // Completely shielded from outsider (403 on analytics/physical, 404 on private session blocks)
    await request(app.getHttpServer())
      .get(`/api/v1/analytics/athletes/${soloAthleteId}/dashboard`)
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/timetrials/sessions/${autoSessionId}/blocks`)
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .expect(404);
  });
});
