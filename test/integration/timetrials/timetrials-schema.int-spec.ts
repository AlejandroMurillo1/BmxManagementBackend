import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import {
  insertAthleteProfile,
  insertOrganization,
  insertTestType,
  insertTimeTrialBlock,
  insertTimeTrialRound,
  insertTrack,
  insertTrainingSession,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TimeTrials Schema, Seeds, Immutability Trigger & Cross-Schema FKs (Integration)', () => {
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

  it('[INT-TT-01] [INT-TT-11] should verify 4 seeded Colombia tracks, 4 seeded global test_types, and all analytical indexes', async () => {
    const tracks = await ds.query(
      `SELECT id, name, city, length_meters, surface_type, is_verified
         FROM timetrials.tracks
        WHERE is_verified = true
        ORDER BY id ASC`,
    );
    expect(tracks).toEqual([
      {
        id: '20000000-0000-4000-8000-000000000001',
        name: 'Pista Challenger Cali',
        city: 'Cali',
        length_meters: null,
        surface_type: null,
        is_verified: true,
      },
      {
        id: '20000000-0000-4000-8000-000000000002',
        name: 'Pista Supercross Mariana Pajón',
        city: 'Medellín',
        length_meters: null,
        surface_type: null,
        is_verified: true,
      },
      {
        id: '20000000-0000-4000-8000-000000000003',
        name: 'Pista PRD Bogotá',
        city: 'Bogotá',
        length_meters: null,
        surface_type: null,
        is_verified: true,
      },
      {
        id: '20000000-0000-4000-8000-000000000004',
        name: 'Pista Peñamonte',
        city: 'Ubaté',
        length_meters: null,
        surface_type: null,
        is_verified: true,
      },
    ]);

    const testTypes = await ds.query(
      `SELECT id, organization_id, name, category, distance_meters, is_system_default
         FROM timetrials.test_types
        WHERE is_system_default = true
        ORDER BY id ASC`,
    );
    expect(testTypes).toEqual([
      {
        id: '30000000-0000-4000-8000-000000000001',
        organization_id: null,
        name: 'Vuelta Completa',
        category: 'FULL_LAP',
        distance_meters: null,
        is_system_default: true,
      },
      {
        id: '30000000-0000-4000-8000-000000000002',
        organization_id: null,
        name: 'Holeshot',
        category: 'HOLESHOT',
        distance_meters: null,
        is_system_default: true,
      },
      {
        id: '30000000-0000-4000-8000-000000000003',
        organization_id: null,
        name: 'Primera Recta',
        category: 'STRAIGHT',
        distance_meters: null,
        is_system_default: true,
      },
      {
        id: '30000000-0000-4000-8000-000000000004',
        organization_id: null,
        name: 'Salida de Partidor',
        category: 'GATE_START',
        distance_meters: null,
        is_system_default: true,
      },
    ]);

    const idxRows: Array<{ indexname: string }> = await ds.query(
      `SELECT indexname
         FROM pg_indexes
        WHERE schemaname = 'timetrials'`,
    );
    const indexNames = idxRows.map((r) => r.indexname);
    expect(indexNames).toEqual(
      expect.arrayContaining([
        'uq_tracks_name_city_ci',
        'ix_tracks_verified_city',
        'uq_test_types_global_name_ci',
        'uq_test_types_org_name_ci',
        'ix_tt_blocks_session',
        'ix_tt_rounds_athlete_recorded',
        'ix_tt_rounds_athlete_valid_time',
        'ix_tt_rounds_block_athlete_round',
        'ix_tt_rounds_valid_visibility',
      ]),
    );
  });

  it('[INT-TT-02] should enforce fk_training_sessions_track rejecting unknown track_id with 23503 and accepting seeded Cali track', async () => {
    const coach = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: coach.id });

    await expect(
      insertTrainingSession(ds, {
        organizationId: org.id,
        trackId: randomUUID(),
        createdBy: coach.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23503',
        constraint: 'fk_training_sessions_track',
      }),
    });

    const validSession = await insertTrainingSession(ds, {
      organizationId: org.id,
      trackId: '20000000-0000-4000-8000-000000000001',
      createdBy: coach.id,
    });
    expect(validSession.id).toBeDefined();
  });

  it('[INT-TT-03] [INT-TT-04] [INT-TT-05] [INT-TT-06] should enforce trg_tt_rounds_immutability blocking immutable field UPDATEs and DELETE with P0001 while allowing validation state updates', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const org = await insertOrganization(ds, { createdBy: user.id });
    const session = await insertTrainingSession(ds, {
      organizationId: org.id,
      createdBy: user.id,
    });
    const block = await insertTimeTrialBlock(ds, {
      sessionId: session.id,
      createdBy: user.id,
    });
    const round = await insertTimeTrialRound(ds, {
      blockId: block.id,
      athleteId: athlete.id,
      recordedBy: user.id,
    });

    // INT-TT-03: UPDATE time_ms -> P0001
    await expect(
      ds.query(`UPDATE timetrials.time_trial_rounds SET time_ms = 1000 WHERE id = $1`, [
        round.id,
      ]),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: 'P0001' }),
    });

    // INT-TT-04: UPDATE bike_snapshot -> P0001
    await expect(
      ds.query(
        `UPDATE timetrials.time_trial_rounds SET bike_snapshot = '{}'::jsonb WHERE id = $1`,
        [round.id],
      ),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: 'P0001' }),
    });

    // INT-TT-05: UPDATE is_valid + invalidation_reason -> ALLOWED
    await ds.query(
      `UPDATE timetrials.time_trial_rounds
          SET is_valid = false, invalidation_reason = 'Caída en peralte 1'
        WHERE id = $1`,
      [round.id],
    );
    const rows = await ds.query(
      `SELECT is_valid, invalidation_reason FROM timetrials.time_trial_rounds WHERE id = $1`,
      [round.id],
    );
    expect(rows[0]).toEqual({
      is_valid: false,
      invalidation_reason: 'Caída en peralte 1',
    });

    // INT-TT-06: DELETE row -> P0001
    await expect(
      ds.query(`DELETE FROM timetrials.time_trial_rounds WHERE id = $1`, [round.id]),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: 'P0001' }),
    });
  });

  it('[INT-TT-07] [INT-TT-08] [INT-TT-09] [INT-TT-10] should enforce CHECK constraints and case-insensitive / composite UNIQUE constraints across tracks, test_types and time_trial_rounds', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const org = await insertOrganization(ds, { createdBy: user.id });
    const session = await insertTrainingSession(ds, {
      organizationId: org.id,
      createdBy: user.id,
    });
    const block = await insertTimeTrialBlock(ds, {
      sessionId: session.id,
      createdBy: user.id,
    });

    // INT-TT-07: is_valid = false without invalidation_reason -> 23514 ck_tt_rounds_invalidation
    await expect(
      insertTimeTrialRound(ds, {
        blockId: block.id,
        athleteId: athlete.id,
        roundNumber: 1,
        isValid: false,
        invalidationReason: null,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23514',
        constraint: 'ck_tt_rounds_invalidation',
      }),
    });

    // INT-TT-08: time_ms = 0, reaction_time_ms = 0, rest_seconds = -1 -> 23514
    await expect(
      insertTimeTrialRound(ds, {
        blockId: block.id,
        athleteId: athlete.id,
        roundNumber: 1,
        timeMs: 0,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23514' }),
    });

    await expect(
      insertTimeTrialRound(ds, {
        blockId: block.id,
        athleteId: athlete.id,
        roundNumber: 1,
        reactionTimeMs: 0,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23514' }),
    });

    await expect(
      insertTimeTrialRound(ds, {
        blockId: block.id,
        athleteId: athlete.id,
        roundNumber: 1,
        restSeconds: -1,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23514' }),
    });

    // INT-TT-09: duplicate (block_id, athlete_id, round_number) -> 23505 uq_tt_rounds_block_athlete_round
    await insertTimeTrialRound(ds, {
      blockId: block.id,
      athleteId: athlete.id,
      roundNumber: 1,
      recordedBy: user.id,
    });
    await expect(
      insertTimeTrialRound(ds, {
        blockId: block.id,
        athleteId: athlete.id,
        roundNumber: 1,
        recordedBy: user.id,
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({
        code: '23505',
        constraint: 'uq_tt_rounds_block_athlete_round',
      }),
    });

    // INT-TT-10: duplicate global test_type (case-insensitive) & duplicate track (name, city)
    await expect(
      insertTestType(ds, {
        organizationId: null,
        name: '  holeshot  ',
        category: 'HOLESHOT',
      }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23505' }),
    });

    await insertTrack(ds, { name: 'Pista Envigado', city: 'Envigado' });
    await expect(
      insertTrack(ds, { name: '  pista envigado  ', city: '  ENVIGADO ' }),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23505' }),
    });
  });
});
