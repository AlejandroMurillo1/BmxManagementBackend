import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

describe('Training Module — Autonomous Athlete Sessions & sRPE (E2E)', () => {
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

  it('[E2E-TRA-01..04] should allow an autonomous athlete with 0 memberships to create a PRIVATE session, report fatigue/sRPE and isolate from other users', async () => {
    const soloAthlete = await registerUser(app, {
      email: 'solo.rider@bmx.co',
      createAthleteProfile: true,
    });
    const otherUser = await registerUser(app, {
      email: 'other.rider@bmx.co',
      createAthleteProfile: true,
    });

    // E2E-TRA-03: Autonomous session with visibility ORGANIZATION -> 422 AUTONOMOUS_SESSION_MUST_BE_PRIVATE
    const badVisibilityRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        title: 'Autónoma Pública Inválida',
        sessionType: 'SPRINTS',
        scheduledAt: '2026-03-20T13:00:00.000Z',
        visibility: 'ORGANIZATION',
      })
      .expect(422);
    expect(badVisibilityRes.body.code).toBe('AUTONOMOUS_SESSION_MUST_BE_PRIVATE');

    // Personal training cycle + E2E-TRA-01: Autonomous 45-min session
    const personalCycleRes = await request(app.getHttpServer())
      .post('/api/v1/training/cycles')
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        name: 'Bloque Sprints Autónomo',
        startDate: '2026-03-01',
        endDate: '2026-03-31',
      })
      .expect(201);
    expect(personalCycleRes.body.organizationId).toBeNull();

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({
        cycleId: personalCycleRes.body.id as string,
        title: 'Sprints en Recta',
        sessionType: 'SPRINTS',
        scheduledAt: '2026-03-20T13:00:00.000Z',
        durationMinutes: 45,
      })
      .expect(201);

    const sessionId = createRes.body.id as string;
    expect(createRes.body.organizationId).toBeNull();
    expect(createRes.body.visibility).toBe('PRIVATE');
    expect(createRes.body.attendances).toHaveLength(1);
    expect(createRes.body.attendances[0]).toMatchObject({
      athleteId: soloAthlete.athleteProfileId,
      rsvpStatus: 'GOING',
      actualStatus: 'PRESENT',
      confirmedBy: soloAthlete.userId,
    });

    // E2E-TRA-02: Report fatigue 6 on 45-min session -> srpe = 6 * 45 = 270
    const fatigueRes = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/fatigue`)
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .send({ rpeFatigue: 6, athleteNotes: 'Sensaciones rápidas' })
      .expect(200);
    expect(fatigueRes.body.rpeFatigue).toBe(6);
    expect(fatigueRes.body.srpe).toBe(270);

    // Appears in user's personal session feed
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${soloAthlete.accessToken}`)
      .expect(200);
    expect(listRes.body.total).toBe(1);
    expect(listRes.body.items[0].id).toBe(sessionId);

    // E2E-TRA-04: Another user reading the autonomous session gets 404
    const unauthorizedGet = await request(app.getHttpServer())
      .get(`/api/v1/training/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${otherUser.accessToken}`)
      .expect(404);
    expect(unauthorizedGet.body.code).toBe('TRAINING_SESSION_NOT_FOUND');
  });
});
