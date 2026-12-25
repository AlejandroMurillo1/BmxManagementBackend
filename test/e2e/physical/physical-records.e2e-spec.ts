import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

const BACK_SQUAT_ID = '40000000-0000-4000-8000-000000000001';
const DEADLIFT_ID = '40000000-0000-4000-8000-000000000002';

describe('Physical Module — Exercises, Body Measurements, 1RM Verification & Relative Strength (E2E)', () => {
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

  it('[E2E-PH-01..05] should verify auto-verification vs self-record, historical relativeStrengthRatio lookup, org exercises and SELECTION > CLUB RBAC', async () => {
    const clubCoach = await registerUser(app, {
      email: 'coach.club@bmx.co',
      createAthleteProfile: false,
    });
    const selectionCoach = await registerUser(app, {
      email: 'coach.selection@bmx.co',
      createAthleteProfile: false,
    });
    const rivalCoach = await registerUser(app, {
      email: 'coach.rival@bmx.co',
      createAthleteProfile: false,
    });
    const athlete = await registerUser(app, {
      email: 'rider.physical@bmx.co',
      createAthleteProfile: true,
    });
    const athleteId = athlete.athleteProfileId as string;

    // Create Club C, Selection S, and Rival Club R
    const clubRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({ name: 'Club BMX Fuerza Cali', type: 'CLUB', city: 'Cali' })
      .expect(201);
    const clubId = clubRes.body.id as string;

    const selectionRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .send({ name: 'Selección Colombia BMX', type: 'SELECTION', city: 'Bogotá' })
      .expect(201);
    const selectionId = selectionRes.body.id as string;

    await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${rivalCoach.accessToken}`)
      .send({ name: 'Club BMX Ajeno', type: 'CLUB', city: 'Pereira' })
      .expect(201);

    // Athlete joins BOTH Club C and Selection S
    for (const [orgId, staffToken] of [
      [clubId, clubCoach.accessToken],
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

    // Exercise catalog: 5 global defaults + custom Club C exercise
    const globalExercises = await request(app.getHttpServer())
      .get('/api/v1/physical/exercises')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(200);
    expect(globalExercises.body).toHaveLength(5);

    const customExRes = await request(app.getHttpServer())
      .post('/api/v1/physical/exercises')
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        organizationId: clubId,
        name: 'Salto Cajón BMX 95cm',
        category: 'PLYOMETRICS',
      })
      .expect(201);
    expect(customExRes.body.isSystemDefault).toBe(false);

    const clubExercises = await request(app.getHttpServer())
      .get(`/api/v1/physical/exercises?organizationId=${clubId}`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(200);
    expect(clubExercises.body).toHaveLength(6);

    // E2E-PH-01: Athlete records 70 kg on 2026-01-10 -> self-records 1RM Back Squat 140 kg on 2026-01-15
    await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athleteId}/body-measurements`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        weightKg: 70,
        heightCm: 176,
        bodyFatPct: 10.5,
        extraMetrics: { wingspanCm: 178 },
        recordedAt: '2026-01-10',
      })
      .expect(201);

    const selfSquatRes = await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athleteId}/one-rms`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        exerciseId: BACK_SQUAT_ID,
        weightKg: 140,
        measurementMethod: 'DIRECT_TEST',
        recordedAt: '2026-01-15',
      })
      .expect(201);
    expect(selfSquatRes.body).toMatchObject({
      athleteId,
      exerciseId: BACK_SQUAT_ID,
      exerciseName: 'Sentadilla Trasera',
      weightKg: 140,
      isVerified: false,
      relativeStrengthRatio: 2,
      recordedAt: '2026-01-15',
    });

    // E2E-PH-02: Club C Coach records 1RM Deadlift 161 kg on 2026-01-15 for the same athlete
    const coachDeadliftRes = await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athleteId}/one-rms`)
      .set('Authorization', `Bearer ${clubCoach.accessToken}`)
      .send({
        exerciseId: DEADLIFT_ID,
        weightKg: 161,
        measurementMethod: 'ENCODER',
        recordedAt: '2026-01-15',
        notes: 'Control oficial encoder lineal',
      })
      .expect(201);
    expect(coachDeadliftRes.body).toMatchObject({
      athleteId,
      exerciseId: DEADLIFT_ID,
      exerciseName: 'Peso Muerto',
      weightKg: 161,
      isVerified: true,
      relativeStrengthRatio: 2.3,
      recordedAt: '2026-01-15',
    });

    // E2E-PH-03: Athlete records 1RM on 2026-01-05 (before first body measurement on 2026-01-10)
    const preWeightRes = await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athleteId}/one-rms`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({
        exerciseId: BACK_SQUAT_ID,
        weightKg: 135,
        measurementMethod: 'ESTIMATED',
        recordedAt: '2026-01-05',
      })
      .expect(201);
    expect(preWeightRes.body.isVerified).toBe(false);
    expect(preWeightRes.body.relativeStrengthRatio).toBeNull();

    // E2E-PH-04: Rival Club Coach attempts to record 1RM for the athlete -> 403 ATHLETE_ACCESS_DENIED
    const rivalDenied = await request(app.getHttpServer())
      .post(`/api/v1/physical/athletes/${athleteId}/one-rms`)
      .set('Authorization', `Bearer ${rivalCoach.accessToken}`)
      .send({
        exerciseId: BACK_SQUAT_ID,
        weightKg: 150,
        measurementMethod: 'DIRECT_TEST',
        recordedAt: '2026-01-15',
      })
      .expect(403);
    expect(rivalDenied.body.code).toBe('ATHLETE_ACCESS_DENIED');

    // E2E-PH-05: Selection Coach queries GET /physical/athletes/:id/one-rms (and verifiedOnly filter)
    const selectionList = await request(app.getHttpServer())
      .get(`/api/v1/physical/athletes/${athleteId}/one-rms`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(selectionList.body.total).toBe(3);
    expect(selectionList.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          exerciseId: DEADLIFT_ID,
          isVerified: true,
          relativeStrengthRatio: 2.3,
        }),
        expect.objectContaining({
          exerciseId: BACK_SQUAT_ID,
          weightKg: 140,
          isVerified: false,
          relativeStrengthRatio: 2,
        }),
        expect.objectContaining({
          exerciseId: BACK_SQUAT_ID,
          weightKg: 135,
          relativeStrengthRatio: null,
        }),
      ]),
    );

    const verifiedOnlyList = await request(app.getHttpServer())
      .get(`/api/v1/physical/athletes/${athleteId}/one-rms?verifiedOnly=true`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(verifiedOnlyList.body.total).toBe(1);
    expect(verifiedOnlyList.body.items[0].id).toBe(coachDeadliftRes.body.id);

    const selectionBodyList = await request(app.getHttpServer())
      .get(`/api/v1/physical/athletes/${athleteId}/body-measurements`)
      .set('Authorization', `Bearer ${selectionCoach.accessToken}`)
      .expect(200);
    expect(selectionBodyList.body.total).toBe(1);
    expect(selectionBodyList.body.items[0].weightKg).toBe(70);
  });
});
