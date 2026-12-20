import type { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { TIMETRIALS_EVENTS } from '../../../src/modules/timetrials/domain/events/round-recorded.event';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

const CALI_TRACK_ID = '20000000-0000-4000-8000-000000000001';
const HOLESHOT_TEST_TYPE_ID = '30000000-0000-4000-8000-000000000002';
const MAXXIS_TORCH_20_175 = '10000000-0000-4000-8000-000000000006';

describe('TimeTrials Module — RESTful Tracks, TestTypes, Online Recording, Frozen BikeSnapshot & Invalidation (E2E)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let eventEmitter: EventEmitter2;

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    dataSource = ctx.moduleRef.get(DataSource);
    eventEmitter = ctx.moduleRef.get(EventEmitter2);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('[E2E-TT-01..06] should record online blocks & rounds with frozen bike_snapshot, preserve historical gearing after bike edit+archive, emit post-commit events, reject missing bike/float timeMs, and invalidate via RESTful PATCH', async () => {
    const recordedEvents: unknown[] = [];
    const listener = (payload: unknown) => {
      recordedEvents.push(payload);
    };
    eventEmitter.on(TIMETRIALS_EVENTS.ROUND_RECORDED, listener);

    try {
      const president = await registerUser(app, {
        email: 'pres.tt@bmx.co',
        createAthleteProfile: false,
      });
      const coach = await registerUser(app, {
        email: 'coach.tt@bmx.co',
        createAthleteProfile: false,
      });
      const athleteWithBike = await registerUser(app, {
        email: 'rider.bike@bmx.co',
        createAthleteProfile: true,
      });
      const athleteWithoutBike = await registerUser(app, {
        email: 'rider.nobike@bmx.co',
        createAthleteProfile: true,
      });

      // Setup Club + Coach + 2 Athletes
      const clubRes = await request(app.getHttpServer())
        .post('/api/v1/organizations')
        .set('Authorization', `Bearer ${president.accessToken}`)
        .send({ name: 'Club BMX Valle', type: 'CLUB', city: 'Cali' })
        .expect(201);
      const clubId = clubRes.body.id as string;

      const coachInv = await request(app.getHttpServer())
        .post(`/api/v1/organizations/${clubId}/invitations`)
        .set('Authorization', `Bearer ${president.accessToken}`)
        .send({ invitedEmail: coach.email, targetRole: 'COACH' })
        .expect(201);
      await request(app.getHttpServer())
        .post(`/api/v1/invitations/${coachInv.body.invitation.id as string}/accept`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .expect(200);

      for (const ath of [athleteWithBike, athleteWithoutBike]) {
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

      // Catalog endpoints: seeded tracks + community track + custom test type
      const verifiedTracksRes = await request(app.getHttpServer())
        .get('/api/v1/timetrials/tracks')
        .query({ verifiedOnly: 'true' })
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .expect(200);
      expect(verifiedTracksRes.body).toHaveLength(4);

      const newTrackRes = await request(app.getHttpServer())
        .post('/api/v1/timetrials/tracks')
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          name: 'Pista Municipal Yumbo',
          city: 'Yumbo',
          lengthMeters: 365,
          surfaceType: 'SOILTAC',
        })
        .expect(201);
      expect(newTrackRes.body.isVerified).toBe(false);

      const customTypeRes = await request(app.getHttpServer())
        .post('/api/v1/timetrials/test-types')
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          organizationId: clubId,
          name: 'Holeshot + Peralte 1',
          category: 'HOLESHOT',
          distanceMeters: 65,
        })
        .expect(201);
      expect(customTypeRes.body.isSystemDefault).toBe(false);

      const availableTypesRes = await request(app.getHttpServer())
        .get('/api/v1/timetrials/test-types')
        .query({ organizationId: clubId })
        .set('Authorization', `Bearer ${athleteWithBike.accessToken}`)
        .expect(200);
      expect(availableTypesRes.body).toHaveLength(5);

      // Athlete creates primary bike 44/16 Maxxis Torch 20x1.75, 175mm crank
      const bikeRes = await request(app.getHttpServer())
        .post('/api/v1/equipment/bike-setups')
        .set('Authorization', `Bearer ${athleteWithBike.accessToken}`)
        .send({
          name: 'Meybo Holeshot Carbon',
          wheelClass: 'CLASS_20',
          crankLengthMm: 175,
          chainringTeeth: 44,
          rearCogTeeth: 16,
          rearTireId: MAXXIS_TORCH_20_175,
          defaultPsiFront: 85,
          defaultPsiRear: 90,
        })
        .expect(201);
      const bikeId = bikeRes.body.id as string;

      // E2E-TT-01: Coach creates training session at Cali track -> creates block -> records 2 rounds
      const sessionRes = await request(app.getHttpServer())
        .post('/api/v1/training/sessions')
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          organizationId: clubId,
          trackId: CALI_TRACK_ID,
          title: 'Toma Oficial Holeshot Cali',
          sessionType: 'TIME_TRIAL',
          scheduledAt: '2026-04-05T15:00:00.000Z',
          durationMinutes: 90,
        })
        .expect(201);
      const sessionId = sessionRes.body.id as string;

      const blockRes = await request(app.getHttpServer())
        .post(`/api/v1/timetrials/sessions/${sessionId}/blocks`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          testTypeId: HOLESHOT_TEST_TYPE_ID,
          trackCondition: 'DRY',
          windCondition: 'NONE',
          timingMethod: 'PHOTOCELL',
          hasRivals: true,
          notes: 'Fotocelda Brower en línea de holeshot',
        })
        .expect(201);
      const blockId = blockRes.body.id as string;

      // E2E-TT-06: Reject floating-point timeMs: 32.5 -> 400 VALIDATION_FAILED
      const floatTimeRes = await request(app.getHttpServer())
        .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          athleteId: athleteWithBike.athleteProfileId,
          roundNumber: 1,
          timeMs: 32.5,
        })
        .expect(400);
      expect(floatTimeRes.body.code).toBe('VALIDATION_FAILED');

      // Record Round 1 (omitting bikeSetupId -> resolves primary bike automatically)
      const round1Res = await request(app.getHttpServer())
        .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          athleteId: athleteWithBike.athleteProfileId,
          roundNumber: 1,
          timeMs: 3180,
          reactionTimeMs: 140,
          restSeconds: 0,
          psiFront: 88,
          psiRear: 92,
        })
        .expect(201);
      const round1Id = round1Res.body.id as string;
      expect(round1Res.body.bikeSetupId).toBe(bikeId);
      expect(round1Res.body.bikeSnapshot).toMatchObject({
        schemaVersion: 1,
        bikeSetupId: bikeId,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        psiFront: 88,
        psiRear: 92,
        computedGearing: {
          rolloutM: 4.28,
          gearInches: 53.57,
          gainRatio: 3.89,
        },
      });

      // Record Round 2 with splits
      const round2Res = await request(app.getHttpServer())
        .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          athleteId: athleteWithBike.athleteProfileId,
          roundNumber: 2,
          timeMs: 3145,
          reactionTimeMs: 135,
          restSeconds: 240,
          splits: [{ label: '30m', timeMs: 2410 }],
        })
        .expect(201);
      const round2Id = round2Res.body.id as string;
      expect(recordedEvents).toHaveLength(2);

      // E2E-TT-02: Duplicate roundNumber 1 for same athlete in same block -> 409 DUPLICATE_ROUND_NUMBER
      const dupRes = await request(app.getHttpServer())
        .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          athleteId: athleteWithBike.athleteProfileId,
          roundNumber: 1,
          timeMs: 3199,
        })
        .expect(409);
      expect(dupRes.body.code).toBe('DUPLICATE_ROUND_NUMBER');

      // E2E-TT-04: Athlete without any bike setup -> 422 BIKE_SETUP_REQUIRED
      const noBikeRes = await request(app.getHttpServer())
        .post(`/api/v1/timetrials/blocks/${blockId}/rounds`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          athleteId: athleteWithoutBike.athleteProfileId,
          roundNumber: 1,
          timeMs: 3300,
        })
        .expect(422);
      expect(noBikeRes.body.code).toBe('BIKE_SETUP_REQUIRED');

      // E2E-TT-03: HISTORICAL IMMUTABILITY — Athlete changes chainring from 44 -> 45 AND archives bike
      await request(app.getHttpServer())
        .patch(`/api/v1/equipment/bike-setups/${bikeId}`)
        .set('Authorization', `Bearer ${athleteWithBike.accessToken}`)
        .send({ chainringTeeth: 45 })
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/api/v1/equipment/bike-setups/${bikeId}`)
        .set('Authorization', `Bearer ${athleteWithBike.accessToken}`)
        .expect(204);

      const blocksDetailRes = await request(app.getHttpServer())
        .get(`/api/v1/timetrials/sessions/${sessionId}/blocks`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .expect(200);

      expect(blocksDetailRes.body).toHaveLength(1);
      expect(blocksDetailRes.body[0].rounds).toHaveLength(2);
      expect(blocksDetailRes.body[0].rounds[0].bikeSnapshot.chainringTeeth).toBe(44);
      expect(blocksDetailRes.body[0].rounds[0].bikeSnapshot.computedGearing).toEqual({
        rolloutM: 4.28,
        gearInches: 53.57,
        gainRatio: 3.89,
      });

      // E2E-TT-05: RESTful PATCH /timetrials/rounds/:roundId invalidation
      const invalidateRes = await request(app.getHttpServer())
        .patch(`/api/v1/timetrials/rounds/${round2Id}`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          isValid: false,
          invalidationReason: 'Caída en peralte 1 tras el holeshot',
        })
        .expect(200);
      expect(invalidateRes.body.isValid).toBe(false);
      expect(invalidateRes.body.invalidationReason).toBe(
        'Caída en peralte 1 tras el holeshot',
      );

      // Re-invalidating same round -> 409 ROUND_ALREADY_INVALIDATED
      const reInvalidateRes = await request(app.getHttpServer())
        .patch(`/api/v1/timetrials/rounds/${round2Id}`)
        .set('Authorization', `Bearer ${coach.accessToken}`)
        .send({
          isValid: false,
          invalidationReason: 'Segundo intento',
        })
        .expect(409);
      expect(reInvalidateRes.body.code).toBe('ROUND_ALREADY_INVALIDATED');

      // Athlete round history excludes invalid by default, includes with includeInvalid=true
      const validHistory = await request(app.getHttpServer())
        .get(
          `/api/v1/timetrials/athletes/${athleteWithBike.athleteProfileId as string}/rounds`,
        )
        .set('Authorization', `Bearer ${athleteWithBike.accessToken}`)
        .expect(200);
      expect(validHistory.body.total).toBe(1);
      expect(validHistory.body.items[0].id).toBe(round1Id);

      const fullHistory = await request(app.getHttpServer())
        .get(
          `/api/v1/timetrials/athletes/${athleteWithBike.athleteProfileId as string}/rounds`,
        )
        .query({ includeInvalid: 'true' })
        .set('Authorization', `Bearer ${athleteWithBike.accessToken}`)
        .expect(200);
      expect(fullHistory.body.total).toBe(2);
    } finally {
      eventEmitter.off(TIMETRIALS_EVENTS.ROUND_RECORDED, listener);
    }
  });
});
