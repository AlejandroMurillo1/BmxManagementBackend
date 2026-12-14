import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

const MAXXIS_TORCH_20_160 = '10000000-0000-4000-8000-000000000005';
const MAXXIS_TORCH_20_175 = '10000000-0000-4000-8000-000000000006';
const MAXXIS_TORCH_20_185 = '10000000-0000-4000-8000-000000000007';
const MAXXIS_TORCH_24_175 = '10000000-0000-4000-8000-000000000008';

describe('Equipment Module — RESTful Tire Catalog, Gearing & Bike Setups (E2E)', () => {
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

  it('[E2E-EQ-01] [E2E-EQ-09] should expose 12 seeded tire-specs and stateless RESTful GET /gearing-calculations', async () => {
    const coachNoProfile = await registerUser(app, {
      email: 'coach.noprofile@bmx.co',
      createAthleteProfile: false,
    });

    const allTiresRes = await request(app.getHttpServer())
      .get('/api/v1/equipment/tire-specs')
      .set('Authorization', `Bearer ${coachNoProfile.accessToken}`)
      .expect(200);
    expect(allTiresRes.body).toHaveLength(12);

    const filteredRes = await request(app.getHttpServer())
      .get('/api/v1/equipment/tire-specs')
      .query({ sizeLabel: '20 x 1.75' })
      .set('Authorization', `Bearer ${coachNoProfile.accessToken}`)
      .expect(200);
    expect(filteredRes.body).toHaveLength(3);

    // E2E-EQ-09: RESTful GET /equipment/gearing-calculations (EQ-GEAR-02 exact match)
    const calcRes = await request(app.getHttpServer())
      .get('/api/v1/equipment/gearing-calculations')
      .query({
        chainringTeeth: 43,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_160,
        crankLengthMm: 170,
      })
      .set('Authorization', `Bearer ${coachNoProfile.accessToken}`)
      .expect(200);

    expect(calcRes.body).toEqual({
      rolloutM: 4.11,
      gearInches: 51.55,
      gainRatio: 3.85,
    });
  });

  it('[E2E-EQ-02] [E2E-EQ-03] [E2E-EQ-04] [E2E-EQ-07] should execute full bike setup lifecycle, atomic primary switching, anti-enumeration and soft-archiving', async () => {
    const athleteA = await registerUser(app, {
      email: 'athlete.a@bmx.co',
      createAthleteProfile: true,
    });
    const athleteB = await registerUser(app, {
      email: 'athlete.b@bmx.co',
      createAthleteProfile: true,
    });

    // E2E-EQ-02: First bike auto-becomes primary with exact gearing metrics
    const create1Res = await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .send({
        name: 'Meybo Holeshot Carbon',
        wheelClass: 'CLASS_20',
        frame: 'Meybo HSX',
        frameSize: 'Pro XXL',
        handlebar: 'Box One',
        handlebarRiseIn: 8.25,
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_175,
        frontTireId: MAXXIS_TORCH_20_185,
        defaultPsiFront: 85,
        defaultPsiRear: 90,
      })
      .expect(201);

    const bike1Id = create1Res.body.id as string;
    expect(create1Res.body.isPrimary).toBe(true);
    expect(create1Res.body.isActive).toBe(true);
    expect(create1Res.body.computedGearing).toEqual({
      rolloutM: 4.28,
      gearInches: 53.57,
      gainRatio: 3.89,
    });

    // E2E-EQ-03: Create second bike with isPrimary: true -> demotes bike1
    const create2Res = await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .send({
        name: 'Cruiser 24 Race',
        wheelClass: 'CRUISER_24',
        crankLengthMm: 177.5,
        chainringTeeth: 41,
        rearCogTeeth: 18,
        rearTireId: MAXXIS_TORCH_24_175,
        isPrimary: true,
      })
      .expect(201);

    const bike2Id = create2Res.body.id as string;
    expect(create2Res.body.isPrimary).toBe(true);

    const bike1After = await request(app.getHttpServer())
      .get(`/api/v1/equipment/bike-setups/${bike1Id}`)
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .expect(200);
    expect(bike1After.body.isPrimary).toBe(false);

    // RESTful PATCH { isPrimary: true } promotes bike1 back and demotes bike2 atomically
    const patch1Res = await request(app.getHttpServer())
      .patch(`/api/v1/equipment/bike-setups/${bike1Id}`)
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .send({ isPrimary: true })
      .expect(200);
    expect(patch1Res.body.isPrimary).toBe(true);

    const bike2AfterPatch = await request(app.getHttpServer())
      .get(`/api/v1/equipment/bike-setups/${bike2Id}`)
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .expect(200);
    expect(bike2AfterPatch.body.isPrimary).toBe(false);

    // E2E-EQ-04: Athlete B querying Athlete A's bike gets 404 BIKE_SETUP_NOT_FOUND
    const foreignGet = await request(app.getHttpServer())
      .get(`/api/v1/equipment/bike-setups/${bike1Id}`)
      .set('Authorization', `Bearer ${athleteB.accessToken}`)
      .expect(404);
    expect(foreignGet.body.code).toBe('BIKE_SETUP_NOT_FOUND');

    // E2E-EQ-07: DELETE archives bike1 (204); hidden by default, visible with includeArchived=true
    await request(app.getHttpServer())
      .delete(`/api/v1/equipment/bike-setups/${bike1Id}`)
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .expect(204);

    const defaultListRes = await request(app.getHttpServer())
      .get('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .expect(200);
    expect(defaultListRes.body).toHaveLength(1);
    expect(defaultListRes.body[0]?.id).toBe(bike2Id);

    const withArchivedRes = await request(app.getHttpServer())
      .get('/api/v1/equipment/bike-setups?includeArchived=true')
      .set('Authorization', `Bearer ${athleteA.accessToken}`)
      .expect(200);
    expect(withArchivedRes.body).toHaveLength(2);
    const archivedItem = withArchivedRes.body.find(
      (b: { id: string }) => b.id === bike1Id,
    );
    expect(archivedItem).toMatchObject({
      id: bike1Id,
      isActive: false,
      isPrimary: false,
    });
  });

  it('[E2E-EQ-05] [E2E-EQ-06] [E2E-EQ-08] should enforce TIRE_WHEEL_CLASS_MISMATCH (422), ATHLETE_PROFILE_REQUIRED (403) and VALIDATION_FAILED (400)', async () => {
    const rider = await registerUser(app, {
      email: 'rider.errors@bmx.co',
      createAthleteProfile: true,
    });
    const nonAthlete = await registerUser(app, {
      email: 'staff.only@bmx.co',
      createAthleteProfile: false,
    });

    // E2E-EQ-05: CLASS_20 with 24" tire -> 422 TIRE_WHEEL_CLASS_MISMATCH
    const mismatchRes = await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .send({
        name: 'Incompatible Wheel',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_24_175,
      })
      .expect(422);
    expect(mismatchRes.body.code).toBe('TIRE_WHEEL_CLASS_MISMATCH');

    // E2E-EQ-06: User without athlete profile -> 403 ATHLETE_PROFILE_REQUIRED
    const noProfileRes = await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${nonAthlete.accessToken}`)
      .send({
        name: 'Coach Bike',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 16,
        rearTireId: MAXXIS_TORCH_20_175,
      })
      .expect(403);
    expect(noProfileRes.body.code).toBe('ATHLETE_PROFILE_REQUIRED');

    // E2E-EQ-08: rearCogTeeth: 0 -> 400 VALIDATION_FAILED
    const invalidRes = await request(app.getHttpServer())
      .post('/api/v1/equipment/bike-setups')
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .send({
        name: 'Zero Cog',
        wheelClass: 'CLASS_20',
        crankLengthMm: 175,
        chainringTeeth: 44,
        rearCogTeeth: 0,
        rearTireId: MAXXIS_TORCH_20_175,
      })
      .expect(400);
    expect(invalidRes.body.code).toBe('VALIDATION_FAILED');
  });
});
