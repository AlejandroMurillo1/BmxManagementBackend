import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import {
  insertAthleteProfile,
  insertBikeSetup,
  insertTireSpec,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

interface PgError {
  code?: string;
  constraint?: string;
}

async function expectPgError(
  promise: Promise<unknown>,
  expectedCode: string,
  expectedConstraint?: string,
): Promise<void> {
  let caught: PgError | undefined;
  try {
    await promise;
  } catch (err) {
    caught = err as PgError;
  }
  expect(caught).toBeDefined();
  expect(caught?.code).toBe(expectedCode);
  if (expectedConstraint) {
    expect(caught?.constraint).toBe(expectedConstraint);
  }
}

describe('Equipment PostgreSQL 3NF Schema, Constraints & Seeds (Integration)', () => {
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

  it('[INT-EQ-01] should preload 12 system default BMX tire_specs with exact derived dimensions', async () => {
    const rows: Array<{
      id: string;
      brand: string;
      model: string;
      size_label: string;
      effective_circumference_mm: string;
      effective_diameter_in: string;
      is_system_default: boolean;
    }> = await ds.query(
      `SELECT id, brand, model, size_label, effective_circumference_mm::text, effective_diameter_in::text, is_system_default
       FROM equipment.tire_specs
       WHERE is_system_default = true
       ORDER BY id ASC`,
    );

    expect(rows).toHaveLength(12);
    expect(rows[0]).toEqual({
      id: '10000000-0000-4000-8000-000000000001',
      brand: 'Tioga',
      model: 'Fastr X',
      size_label: '20 x 1.60',
      effective_circumference_mm: '1530.84',
      effective_diameter_in: '19.18',
      is_system_default: true,
    });
    expect(rows[5]).toEqual({
      id: '10000000-0000-4000-8000-000000000006',
      brand: 'Maxxis',
      model: 'Torch',
      size_label: '20 x 1.75',
      effective_circumference_mm: '1554.77',
      effective_diameter_in: '19.48',
      is_system_default: true,
    });
    expect(rows[11]).toEqual({
      id: '10000000-0000-4000-8000-000000000012',
      brand: 'Vee Tire',
      model: 'Speedbooster',
      size_label: '24 x 1.75',
      effective_circumference_mm: '1872.08',
      effective_diameter_in: '23.46',
      is_system_default: true,
    });
  });

  it('[INT-EQ-02] should reject a second primary bike for the same athlete with 23505 uq_bike_setups_one_primary_per_athlete while allowing multiple non-primary bikes', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });

    await insertBikeSetup(ds, { athleteId: athlete.id, name: 'Primary 1', isPrimary: true });
    await insertBikeSetup(ds, { athleteId: athlete.id, name: 'Spare 1', isPrimary: false });
    await insertBikeSetup(ds, { athleteId: athlete.id, name: 'Spare 2', isPrimary: false });

    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, name: 'Primary 2', isPrimary: true }),
      '23505',
      'uq_bike_setups_one_primary_per_athlete',
    );
  });

  it('[INT-EQ-03] should allow primary bikes simultaneously across different athletes', async () => {
    const u1 = await insertUser(ds);
    const u2 = await insertUser(ds);
    const a1 = await insertAthleteProfile(ds, { userId: u1.id });
    const a2 = await insertAthleteProfile(ds, { userId: u2.id });

    const b1 = await insertBikeSetup(ds, { athleteId: a1.id, isPrimary: true });
    const b2 = await insertBikeSetup(ds, { athleteId: a2.id, isPrimary: true });

    expect(b1.id).toBeDefined();
    expect(b2.id).toBeDefined();
  });

  it('[INT-EQ-04] should reject is_primary=true when is_active=false with 23514 ck_bike_setups_primary_requires_active', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });

    await expectPgError(
      insertBikeSetup(ds, {
        athleteId: athlete.id,
        isPrimary: true,
        isActive: false,
      }),
      '23514',
      'ck_bike_setups_primary_requires_active',
    );
  });

  it('[INT-EQ-05] should enforce CHECK constraints on wheel_class, teeth, crank_length, handlebar_rise, psi and non-blank name', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });

    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, rearCogTeeth: 0 }),
      '23514',
      'ck_bike_setups_cog',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, chainringTeeth: -1 }),
      '23514',
      'ck_bike_setups_chainring',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, crankLengthMm: 0 }),
      '23514',
      'ck_bike_setups_crank',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, wheelClass: 'BMX' }),
      '23514',
      'ck_bike_setups_wheel_class',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, handlebarRiseIn: 16 }),
      '23514',
      'ck_bike_setups_rise',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, defaultPsiFront: 0 }),
      '23514',
      'ck_bike_setups_psi',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, name: '   ' }),
      '23514',
      'ck_bike_setups_name_not_blank',
    );
  });

  it('[INT-EQ-06] should reject unknown athlete_id, rear_tire_id or front_tire_id with 23503 foreign key violation', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });

    await expectPgError(
      insertBikeSetup(ds, { athleteId: randomUUID() }),
      '23503',
      'fk_bike_setups_athlete',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, rearTireId: randomUUID() }),
      '23503',
      'fk_bike_setups_rear_tire',
    );
    await expectPgError(
      insertBikeSetup(ds, { athleteId: athlete.id, frontTireId: randomUUID() }),
      '23503',
      'fk_bike_setups_front_tire',
    );
  });

  it('[INT-EQ-07] should enforce tire_specs CHECK constraints on size_label, circumference, diameter and UNIQUE (brand, model, size_label)', async () => {
    await expectPgError(
      insertTireSpec(ds, { sizeLabel: '26 x 2.10' }),
      '23514',
      'ck_tire_specs_size_label',
    );
    await expectPgError(
      insertTireSpec(ds, { effectiveCircumferenceMm: 0 }),
      '23514',
      'ck_tire_specs_circumference',
    );
    await expectPgError(
      insertTireSpec(ds, { effectiveDiameterIn: -5 }),
      '23514',
      'ck_tire_specs_diameter',
    );
    await expectPgError(
      insertTireSpec(ds, {
        brand: 'Maxxis',
        model: 'Torch',
        sizeLabel: '20 x 1.75',
      }),
      '23505',
      'uq_tire_specs_brand_model_size',
    );
  });

  it('[INT-EQ-08] should RESTRICT deleting a tire_spec or athlete_profile referenced by bike_setups (23503)', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const customTire = await insertTireSpec(ds, {
      brand: 'IRC',
      model: 'Siren Pro',
      sizeLabel: '20 x 1.75',
    });

    await insertBikeSetup(ds, {
      athleteId: athlete.id,
      rearTireId: customTire.id,
    });

    await expectPgError(
      ds.query('DELETE FROM equipment.tire_specs WHERE id = $1', [customTire.id]),
      '23503',
      'fk_bike_setups_rear_tire',
    );
    await expectPgError(
      ds.query('DELETE FROM iam.athlete_profiles WHERE id = $1', [athlete.id]),
      '23503',
      'fk_bike_setups_athlete',
    );
  });
});
