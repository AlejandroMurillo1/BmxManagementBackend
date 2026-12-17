import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

describe('Training Module — Organization Cycles, Sessions, RSVP, Roll-Call & sRPE (E2E)', () => {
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

  async function createClubWithTwoAthletes() {
    const president = await registerUser(app, {
      email: 'president.club@bmx.co',
      createAthleteProfile: false,
    });
    const coach = await registerUser(app, {
      email: 'coach.club@bmx.co',
      createAthleteProfile: false,
    });
    const athlete1 = await registerUser(app, {
      email: 'athlete1.club@bmx.co',
      createAthleteProfile: true,
    });
    const athlete2 = await registerUser(app, {
      email: 'athlete2.club@bmx.co',
      createAthleteProfile: true,
    });

    const orgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ name: 'Club BMX Antioquia', type: 'CLUB', city: 'Medellín' })
      .expect(201);
    const clubId = orgRes.body.id as string;

    // Invite & accept coach
    const coachInv = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${clubId}/invitations`)
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ invitedEmail: coach.email, targetRole: 'COACH' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${coachInv.body.invitation.id as string}/accept`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .expect(200);

    // Invite & accept athlete1 and athlete2
    for (const ath of [athlete1, athlete2]) {
      const inv = await request(app.getHttpServer())
        .post(`/api/v1/organizations/${clubId}/invitations`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({ invitedEmail: ath.email, targetRole: 'ATHLETE' })
        .expect(201);
      await request(app.getHttpServer())
        .post(`/api/v1/invitations/${inv.body.invitation.id as string}/accept`)
        .set('Authorization', `Bearer ${ath.accessToken}`)
        .expect(200);
    }

    return { president, coach, athlete1, athlete2, clubId };
  }

  it('[E2E-TR-01..06] [E2E-TR-08..10] should execute full club session lifecycle: cycle -> session -> RSVP -> IN_PROGRESS -> roll-call -> fatigue/sRPE -> COMPLETED and enforce RBAC/invariants', async () => {
    const { coach, athlete1, athlete2, clubId } = await createClubWithTwoAthletes();
    const outsider = await registerUser(app, {
      email: 'outsider@bmx.co',
      createAthleteProfile: true,
    });

    // E2E-TR-01: Coach creates organization training cycle + 60-min session
    const cycleRes = await request(app.getHttpServer())
      .post('/api/v1/training/cycles')
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({
        organizationId: clubId,
        name: 'Macrociclo Copa Nacional',
        startDate: '2026-03-01',
        endDate: '2026-06-30',
        notes: 'Foco en potencia de salida',
      })
      .expect(201);
    const cycleId = cycleRes.body.id as string;

    const listCyclesRes = await request(app.getHttpServer())
      .get('/api/v1/training/cycles')
      .query({ organizationId: clubId })
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .expect(200);
    expect(listCyclesRes.body).toHaveLength(1);

    await request(app.getHttpServer())
      .patch(`/api/v1/training/cycles/${cycleId}`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({ name: 'Macrociclo Copa Nacional I' })
      .expect(200);

    const sessionRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({
        organizationId: clubId,
        cycleId,
        title: 'Partidor y Primera Recta',
        sessionType: 'GATE_START',
        scheduledAt: '2026-03-15T15:00:00.000Z',
        durationMinutes: 60,
        planNotes: '8 repeticiones al 100%',
      })
      .expect(201);

    const sessionId = sessionRes.body.id as string;
    expect(sessionRes.body.status).toBe('SCHEDULED');
    expect(sessionRes.body.visibility).toBe('ORGANIZATION');
    expect(sessionRes.body.attendances).toHaveLength(2);
    expect(
      sessionRes.body.attendances.every(
        (a: { rsvpStatus: string }) => a.rsvpStatus === 'PENDING',
      ),
    ).toBe(true);

    // E2E-TR-08: External user gets 404 anti-enumeration
    const outsiderRes = await request(app.getHttpServer())
      .get(`/api/v1/training/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .expect(404);
    expect(outsiderRes.body.code).toBe('TRAINING_SESSION_NOT_FOUND');

    // E2E-TR-02: A1 submits RSVP GOING, A2 submits NOT_GOING
    const rsvp1 = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/rsvp`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({ rsvpStatus: 'GOING' })
      .expect(200);
    expect(rsvp1.body.rsvpStatus).toBe('GOING');
    expect(rsvp1.body.rsvpAt).toEqual(expect.any(String));

    const rsvp2 = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/rsvp`)
      .set('Authorization', `Bearer ${athlete2.accessToken}`)
      .send({ rsvpStatus: 'NOT_GOING' })
      .expect(200);
    expect(rsvp2.body.rsvpStatus).toBe('NOT_GOING');

    // E2E-TR-06: Athlete A1 cannot confirm roll-call attendances -> 403 SESSION_MANAGEMENT_DENIED
    const forbiddenConfirm = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({
        items: [{ athleteId: athlete1.athleteProfileId, actualStatus: 'PRESENT' }],
      })
      .expect(403);
    expect(forbiddenConfirm.body.code).toBe('SESSION_MANAGEMENT_DENIED');

    // E2E-TR-03: Coach transitions session to IN_PROGRESS via RESTful PATCH and confirms A1 PRESENT, A2 EXCUSED
    const inProgressRes = await request(app.getHttpServer())
      .patch(`/api/v1/training/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200);
    expect(inProgressRes.body.status).toBe('IN_PROGRESS');

    const confirmRes = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({
        items: [
          { athleteId: athlete1.athleteProfileId, actualStatus: 'PRESENT' },
          { athleteId: athlete2.athleteProfileId, actualStatus: 'EXCUSED' },
        ],
      })
      .expect(200);
    expect(confirmRes.body).toHaveLength(2);

    // E2E-TR-04: A1 reports fatigue 7 -> 200, derived srpe = 7 * 60 = 420
    const fatigueRes = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/fatigue`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({ rpeFatigue: 7, athleteNotes: 'Buena reacción en partidor' })
      .expect(200);
    expect(fatigueRes.body.rpeFatigue).toBe(7);
    expect(fatigueRes.body.srpe).toBe(420);

    // Athlete detail endpoint exposes ONLY own attendance; Coach sees both
    const athleteDetail = await request(app.getHttpServer())
      .get(`/api/v1/training/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .expect(200);
    expect(athleteDetail.body.attendances).toHaveLength(1);
    expect(athleteDetail.body.attendances[0].srpe).toBe(420);

    const coachDetail = await request(app.getHttpServer())
      .get(`/api/v1/training/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .expect(200);
    expect(coachDetail.body.attendances).toHaveLength(2);

    // E2E-TR-05: A2 (EXCUSED) cannot report fatigue -> 422 ATTENDANCE_NOT_PRESENT
    const excusedFatigue = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/fatigue`)
      .set('Authorization', `Bearer ${athlete2.accessToken}`)
      .send({ rpeFatigue: 5 })
      .expect(422);
    expect(excusedFatigue.body.code).toBe('ATTENDANCE_NOT_PRESENT');

    // Coach transitions session to COMPLETED
    const completedRes = await request(app.getHttpServer())
      .patch(`/api/v1/training/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({
        status: 'COMPLETED',
        coachSummary: 'Excelente velocidad en los primeros 30 metros',
      })
      .expect(200);
    expect(completedRes.body.status).toBe('COMPLETED');

    // E2E-TR-09: RSVP after COMPLETED -> 409 SESSION_NOT_OPEN_FOR_RSVP
    const lateRsvp = await request(app.getHttpServer())
      .put(`/api/v1/training/sessions/${sessionId}/attendances/me/rsvp`)
      .set('Authorization', `Bearer ${athlete1.accessToken}`)
      .send({ rsvpStatus: 'GOING' })
      .expect(409);
    expect(lateRsvp.body.code).toBe('SESSION_NOT_OPEN_FOR_RSVP');

    // E2E-TR-10: COMPLETED -> IN_PROGRESS -> 409 INVALID_STATUS_TRANSITION
    const invalidTransition = await request(app.getHttpServer())
      .patch(`/api/v1/training/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({ status: 'IN_PROGRESS' })
      .expect(409);
    expect(invalidTransition.body.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('[E2E-TR-07] should reject creating an organization session referencing a cycle from another organization with 422 CYCLE_SCOPE_MISMATCH', async () => {
    const staff = await registerUser(app, {
      email: 'director@bmx.co',
      createAthleteProfile: false,
    });

    const orgARes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${staff.accessToken}`)
      .send({ name: 'Club BMX Bogotá', type: 'CLUB' })
      .expect(201);
    const orgBRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${staff.accessToken}`)
      .send({ name: 'Selección Colombia BMX', type: 'SELECTION' })
      .expect(201);

    const cycleInOrgB = await request(app.getHttpServer())
      .post('/api/v1/training/cycles')
      .set('Authorization', `Bearer ${staff.accessToken}`)
      .send({
        organizationId: orgBRes.body.id as string,
        name: 'Ciclo Selección Mundial',
        startDate: '2026-04-01',
        endDate: '2026-07-31',
      })
      .expect(201);

    const mismatchRes = await request(app.getHttpServer())
      .post('/api/v1/training/sessions')
      .set('Authorization', `Bearer ${staff.accessToken}`)
      .send({
        organizationId: orgARes.body.id as string,
        cycleId: cycleInOrgB.body.id as string,
        title: 'Sesión Cruzada Inválida',
        sessionType: 'TRACK',
        scheduledAt: '2026-04-10T15:00:00.000Z',
      })
      .expect(422);

    expect(mismatchRes.body.code).toBe('CYCLE_SCOPE_MISMATCH');
  });
});
