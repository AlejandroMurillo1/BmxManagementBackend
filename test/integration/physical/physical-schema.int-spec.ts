import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import {
  insertAthleteProfile,
  insertBodyMeasurement,
  insertExercise,
  insertOneRmRecord,
  insertOrganization,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('Physical Schema, Seeds, Constraints & Analytical Indexes (Integration)', () => {
  let ds: DataSource;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-PH-01] [INT-PH-06] should verify 5 seeded global exercises and all physical analytical indexes including ix_body_measurements_athlete_date', async () => {
    const exercises = await ds.query(
      `SELECT id, organization_id, name, category, is_system_default
         FROM physical.exercises
        WHERE is_system_default = true
        ORDER BY id ASC`,
    );

    expect(exercises).toEqual([
      {
        id: '40000000-0000-4000-8000-000000000001',
        organization_id: null,
        name: 'Sentadilla Trasera',
        category: 'STRENGTH',
        is_system_default: true,
      },
      {
        id: '40000000-0000-4000-8000-000000000002',
        organization_id: null,
        name: 'Peso Muerto',
        category: 'STRENGTH',
        is_system_default: true,
      },
      {
        id: '40000000-0000-4000-8000-000000000003',
        organization_id: null,
        name: 'Hip Thrust',
        category: 'STRENGTH',
        is_system_default: true,
      },
      {
        id: '40000000-0000-4000-8000-000000000004',
        organization_id: null,
        name: 'Power Clean',
        category: 'POWER',
        is_system_default: true,
      },
      {
        id: '40000000-0000-4000-8000-000000000005',
        organization_id: null,
        name: 'Press Banca',
        category: 'STRENGTH',
        is_system_default: true,
      },
    ]);

    const idxRows: Array<{ indexname: string }> = await ds.query(
      `SELECT indexname
         FROM pg_indexes
        WHERE schemaname = 'physical'`,
    );
    const indexNames = idxRows.map((r) => r.indexname);
    expect(indexNames).toEqual(
      expect.arrayContaining([
        'uq_exercises_global_name_ci',
        'uq_exercises_org_name_ci',
        'ix_exercises_org',
        'ix_one_rm_athlete_exercise_date',
        'ix_one_rm_athlete_date',
        'ix_body_measurements_athlete_date',
      ]),
    );
  });

  it('[INT-PH-02] [INT-PH-03] should enforce CHECK constraints on one_rm_records and body_measurements (23514)', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });

    // INT-PH-02: one_rm_records.weight_kg = 0 or 501 -> 23514 ck_one_rm_weight_kg
    for (const badOneRmWeight of [0, 501]) {
      await expect(
        insertOneRmRecord(ds, {
          athleteId: athlete.id,
          weightKg: badOneRmWeight,
          recordedBy: user.id,
        }),
      ).rejects.toMatchObject({
        driverError: expect.objectContaining({
          code: '23514',
          constraint: 'ck_one_rm_weight_kg',
        }),
      });
    }

    await expect(
      insertOneRmRecord(ds, {
        athleteId: athlete.id,
        recordedAt: '1999-12-31',
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23514',
        constraint: 'ck_one_rm_recorded_at',
      }),
    });

    // INT-PH-03: body_measurements.body_fat_pct = 65 -> 23514 ck_body_measurements_body_fat
    await expect(
      insertBodyMeasurement(ds, {
        athleteId: athlete.id,
        bodyFatPct: 65,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23514',
        constraint: 'ck_body_measurements_body_fat',
      }),
    });

    await expect(
      insertBodyMeasurement(ds, {
        athleteId: athlete.id,
        weightKg: 251,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23514',
        constraint: 'ck_body_measurements_weight_kg',
      }),
    });

    await expect(
      insertBodyMeasurement(ds, {
        athleteId: athlete.id,
        heightCm: 79,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23514',
        constraint: 'ck_body_measurements_height_cm',
      }),
    });
  });

  it('[INT-PH-04] [INT-PH-05] should enforce cross-schema/intra-schema FKs (23503) and case-insensitive partial unique indexes on exercises (23505)', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const org = await insertOrganization(ds, { createdBy: user.id });

    // INT-PH-04: unknown athlete_id or unknown exercise_id -> 23503
    await expect(
      insertOneRmRecord(ds, {
        athleteId: randomUUID(),
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23503',
        constraint: 'fk_one_rm_athlete',
      }),
    });

    await expect(
      insertOneRmRecord(ds, {
        athleteId: athlete.id,
        exerciseId: randomUUID(),
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23503',
        constraint: 'fk_one_rm_exercise',
      }),
    });

    await expect(
      insertBodyMeasurement(ds, {
        athleteId: randomUUID(),
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23503',
        constraint: 'fk_body_measurements_athlete',
      }),
    });

    // INT-PH-05: duplicate global exercise name (case-insensitive) -> 23505
    await expect(
      insertExercise(ds, {
        organizationId: null,
        name: '  power clean  ',
        category: 'POWER',
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23505' }),
    });

    // Duplicate organization-scoped exercise name (case-insensitive) -> 23505
    await insertExercise(ds, {
      organizationId: org.id,
      name: 'Salto al Cajón 90cm',
      category: 'PLYOMETRICS',
    });
    await expect(
      insertExercise(ds, {
        organizationId: org.id,
        name: '  salto al cajón 90cm ',
        category: 'PLYOMETRICS',
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23505' }),
    });
  });
});
