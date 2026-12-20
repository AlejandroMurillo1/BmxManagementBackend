import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

const MEDELLIN_TRACK_ID = '20000000-0000-4000-8000-000000000002';
const HOLESHOT_TEST_TYPE_ID = '30000000-0000-4000-8000-000000000002';
const MAXXIS_TORCH_20_175 = '10000000-0000-4000-8000-000000000006';

describe('TimeTrials Module — Hierarchical Visibility (SELECTION > CLUB vs PRIVATE) & RBAC (E2E)', () => {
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
    if (app) {
      await app.close();
    }
  });

  it('[E2E-TTR-01] [E2E-TTR-02] should enforce SELECTION > CLUB visibility hierarchy while shielding PRIVATE autonomous rounds and blocking unauthorized invalidation', async () => {
    const clubCoach = await registerUser(app, {
      email: 'coach.cluba@bmx.co',
      createAthleteProfile: false,
    });
    const selectionCoach = await registerUser(app, {
      email: 'coach.selection@bmx.co',
      createAthleteProfile: false,
    });
    const rivalClubCoach = await registerUser(app, {
      email: 'coach.clubb@bmx.co',
      createAthleteProfile: false,
    });
    const athlete = await registerUser(app, {
      email: 'elite.rider@bmx.co',
      createAthleteProfile: true,
    });
    const otherAthlete = await registerUser(app, {
      email: 'teammate.rider@bmx.co',
      createAthleteProfile: true,
    });

    // Create Club C, Selection S, and Rival Club C2 (creator auto-becomes PRESIDENT)
    const clubCRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({ name: 'Club BMX Medellín', type: 'CLUB', city: 'Medellín' })
      .expect(201);
    const clubCId = clubCRes.body.id as string;

    const selectionSRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .send({ name: 'Selección Antioquia BMX', type: 'SELECTION', city: 'Medellín' })
      .expect(201);
    const selectionSId = selectionSRes.body.id as string;

    await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${rivalClubCoach.accessToken}`)
      .send({ name: 'Club BMX Rival', type: 'CLUB', city: 'Bogotá' })
      .expect(201);

    // Athlete joins BOTH Club C and Selection S; otherAthlete joins Club C
    for (const [orgId, staffToken] of [
      [clubCId, clubCoach.accessToken],
      [selectionSId, selectionCoach.accessToken],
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

    const teammateInv = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${clubCId}/invitations`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({ invitedEmail: otherAthlete.email, targetRole: 'ATHLETE' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${teammateInv.body.invitation.id as string}/accept`)
      .set('Authorization', `Bearer ${otherAthlete.accessToken}`)
      .expect(200);

    // Athlete sets up primary bike
    await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        name: 'Meybo Pro 20',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_175,
      })
      .expect(201);

    // 1. Club C session -> record ORGANIZATION round (3180 ms)
    const clubSession = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        organizationId: clubCId,
        trackId: MEDELLIN_TRACK_ID,
        title: 'Toma Tiempos Club C',
        sessionType: 'TIME_TRIAL',
        scheduledAt: '2026-04-06T14:00:00.000Z',
      })
      .expect(201);

    const clubBlock = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/sessions/${clubSession.body.id as string}/blocks`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        testTypeId: HOLESHOT_TEST_TYPE_ID,
        trackCondition: 'DRY',
        timingMethod: 'PHOTOCELL',
      })
      .expect(201);

    const clubRoundRes = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${clubBlock.body.id as string}/rounds`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        athleteId: athlete.athleteProfileId,
        roundNumber: 1,
        timeMs: 3180,
      })
      .expect(201);
    const clubRoundId = clubRoundRes.body.id as string;

    // 2. Autonomous session by athlete -> record PRIVATE round (3110 ms)
    const autoSession = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        trackId: MEDELLIN_TRACK_ID,
        title: 'Toma Privada Mariana Pajón',
        sessionType: 'TIME_TRIAL',
        scheduledAt: '2026-04-07T10:00:00.000Z',
      })
      .expect(201);

    const autoBlock = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/sessions/${autoSession.body.id as string}/blocks`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        testTypeId: HOLESHOT_TEST_TYPE_ID,
        trackCondition: 'DRY',
        timingMethod: 'MANUAL_STOPWATCH',
      })
      .expect(201);

    const privateRoundRes = await request(app.getHttpServer())
      .post(`/api/v1/timetrials/blocks/${autoBlock.body.id as string}/rounds`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        athleteId: athlete.athleteProfileId,
        roundNumber: 1,
        timeMs: 3110,
      })
      .expect(201);
    expect(privateRoundRes.body.visibility).toBe('PRIVATE');

    const athleteRoundsPath = `/api/v1/timetrials/athletes/${athlete.athleteProfileId as string}/rounds`;

    // Owner sees BOTH rounds (ORGANIZATION + PRIVATE)
    const ownerRounds = await request(app.getHttpServer())
      .get(athleteRoundsPath)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(200);
    expect(ownerRounds.body.total).toBe(2);

    // Selection S staff sees Club C ORGANIZATION round (SELECTION > CLUB), NOT PRIVATE round
    const selectionRounds = await request(app.getHttpServer())
      .get(athleteRoundsPath)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(selectionRounds.body.total).toBe(1);
    expect(selectionRounds.body.items[0].id).toBe(clubRoundId);

    // Club C staff sees Club C ORGANIZATION round, NOT PRIVATE round
    const clubRounds = await request(app.getHttpServer())
      .get(athleteRoundsPath)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .expect(200);
    expect(clubRounds.body.total).toBe(1);
    expect(clubRounds.body.items[0].id).toBe(clubRoundId);

    // Rival Club C2 staff receives 403 ATHLETE_ACCESS_DENIED
    const rivalRes = await request(app.getHttpServer())
      .get(athleteRoundsPath)
      .set('Authorization', `Bearer ${rivalClubCoach.accessToken}`)
      .expect(403);
    expect(rivalRes.body.code).toBe('ATHLETE_ACCESS_DENIED');

    // E2E-TTR-02: Teammate athlete tries to invalidate athlete's round -> 403 ROUND_INVALIDATION_DENIED
    const forbiddenInvalidate = await request(app.getHttpServer())
      .patch(`/api/v1/timetrials/rounds/${clubRoundId}`)
      .set('Authorization', `Bearer ${otherAthlete.accessToken}`)
      .send({
        isValid: false,
        invalidationReason: 'Sabotaje no autorizado',
      })
      .expect(403);
    expect(forbiddenInvalidate.body.code).toBe('ROUND_INVALIDATION_DENIED');
  });
});
