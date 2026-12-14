import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import {
  insertAthleteProfile,
  insertOrganization,
  insertSessionAttendance,
  insertTrainingCycle,
  insertTrainingSession,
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

describe('Training PostgreSQL 3NF Schema, Composite FK & Constraints (Integration)', () => {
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

  it('[INT-TR-01] [INT-TR-05] should insert org session with cycle from same org, autonomous session with personal cycle, and org session without cycle', async () => {
    const user = await insertUser(ds);
    const orgO = await insertOrganization(ds, { createdBy: user.id, name: 'Club O' });
    const cycleO = await insertTrainingCycle(ds, {
      organizationId: orgO.id,
      createdBy: user.id,
    });
    const personalCycle = await insertTrainingCycle(ds, {
      organizationId: null,
      createdBy: user.id,
    });

    const orgSessionWithCycle = await insertTrainingSession(ds, {
      organizationId: orgO.id,
      cycleId: cycleO.id,
      createdBy: user.id,
    });
    const orgSessionNoCycle = await insertTrainingSession(ds, {
      organizationId: orgO.id,
      cycleId: null,
      createdBy: user.id,
    });
    const autonomousWithPersonalCycle = await insertTrainingSession(ds, {
      organizationId: null,
      cycleId: personalCycle.id,
      visibility: 'PRIVATE',
      createdBy: user.id,
    });

    expect(orgSessionWithCycle.id).toBeDefined();
    expect(orgSessionNoCycle.id).toBeDefined();
    expect(autonomousWithPersonalCycle.id).toBeDefined();
  });

  it('[INT-TR-02] should REJECT org O session referencing cycle of org P with 23503 fk_training_sessions_cycle_org (composite FK)', async () => {
    const user = await insertUser(ds);
    const orgO = await insertOrganization(ds, { createdBy: user.id, name: 'Club O' });
    const orgP = await insertOrganization(ds, { createdBy: user.id, name: 'Club P' });
    const cycleP = await insertTrainingCycle(ds, {
      organizationId: orgP.id,
      createdBy: user.id,
    });

    await expectPgError(
      insertTrainingSession(ds, {
        organizationId: orgO.id,
        cycleId: cycleP.id,
        createdBy: user.id,
      }),
      '23503',
      'fk_training_sessions_cycle_org',
    );
  });

  it('[INT-TR-03] should REJECT org O session referencing a personal cycle (organization_id NULL) with 23503 fk_training_sessions_cycle_org', async () => {
    const user = await insertUser(ds);
    const orgO = await insertOrganization(ds, { createdBy: user.id, name: 'Club O' });
    const personalCycle = await insertTrainingCycle(ds, {
      organizationId: null,
      createdBy: user.id,
    });

    await expectPgError(
      insertTrainingSession(ds, {
        organizationId: orgO.id,
        cycleId: personalCycle.id,
        createdBy: user.id,
      }),
      '23503',
      'fk_training_sessions_cycle_org',
    );
  });

  it('[INT-TR-04] should REJECT autonomous session referencing non-existent cycle_id with 23503 fk_training_sessions_cycle', async () => {
    const user = await insertUser(ds);

    await expectPgError(
      insertTrainingSession(ds, {
        organizationId: null,
        cycleId: randomUUID(),
        visibility: 'PRIVATE',
        createdBy: user.id,
      }),
      '23503',
      'fk_training_sessions_cycle',
    );
  });

  it('[INT-TR-06] [INT-TR-07] [INT-TR-13] should enforce CHECK constraints on autonomous visibility, cycle dates, duration, session_type and status', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });

    // INT-TR-06
    await expectPgError(
      insertTrainingSession(ds, {
        organizationId: null,
        visibility: 'ORGANIZATION',
        createdBy: user.id,
      }),
      '23514',
      'ck_training_sessions_autonomous_private',
    );

    // INT-TR-07
    await expectPgError(
      insertTrainingCycle(ds, {
        organizationId: org.id,
        startDate: '2026-05-10',
        endDate: '2026-05-01',
        createdBy: user.id,
      }),
      '23514',
      'ck_training_cycles_dates',
    );

    // INT-TR-13
    await expectPgError(
      insertTrainingSession(ds, {
        organizationId: org.id,
        durationMinutes: 0,
        createdBy: user.id,
      }),
      '23514',
      'ck_training_sessions_duration',
    );
    await expectPgError(
      insertTrainingSession(ds, {
        organizationId: org.id,
        sessionType: 'RACE',
        createdBy: user.id,
      }),
      '23514',
      'ck_training_sessions_type',
    );
    await expectPgError(
      insertTrainingSession(ds, {
        organizationId: org.id,
        status: 'DONE',
        createdBy: user.id,
      }),
      '23514',
      'ck_training_sessions_status',
    );
  });

  it('[INT-TR-08] [INT-TR-09] [INT-TR-10] [INT-TR-11] [INT-TR-12] [INT-TR-14] should enforce all session_attendances UNIQUE, FK and CHECK invariants', async () => {
    const user = await insertUser(ds);
    const athlete = await insertAthleteProfile(ds, { userId: user.id });
    const session = await insertTrainingSession(ds, {
      organizationId: null,
      visibility: 'PRIVATE',
      createdBy: user.id,
    });

    await insertSessionAttendance(ds, {
      sessionId: session.id,
      athleteId: athlete.id,
    });

    // INT-TR-08: duplicate (session_id, athlete_id)
    await expectPgError(
      insertSessionAttendance(ds, {
        sessionId: session.id,
        athleteId: athlete.id,
      }),
      '23505',
      'uq_session_attendances_session_athlete',
    );

    const athlete2 = await insertAthleteProfile(ds, {
      userId: (await insertUser(ds)).id,
    });

    // INT-TR-09: rpe_fatigue out of [1, 10]
    for (const badRpe of [0, 11]) {
      await expectPgError(
        insertSessionAttendance(ds, {
          sessionId: session.id,
          athleteId: athlete2.id,
          actualStatus: 'PRESENT',
          confirmedBy: user.id,
          rpeFatigue: badRpe,
        }),
        '23514',
        'ck_session_attendances_rpe_range',
      );
    }

    // INT-TR-10: rpe_fatigue requires actual_status = PRESENT
    await expectPgError(
      insertSessionAttendance(ds, {
        sessionId: session.id,
        athleteId: athlete2.id,
        actualStatus: 'ABSENT',
        confirmedBy: user.id,
        rpeFatigue: 5,
      }),
      '23514',
      'ck_session_attendances_rpe_requires_present',
    );
    await expectPgError(
      insertSessionAttendance(ds, {
        sessionId: session.id,
        athleteId: athlete2.id,
        actualStatus: null,
        confirmedBy: null,
        rpeFatigue: 5,
      }),
      '23514',
      'ck_session_attendances_rpe_requires_present',
    );

    // INT-TR-11: actual_status PRESENT without confirmed_by
    await expectPgError(
      insertSessionAttendance(ds, {
        sessionId: session.id,
        athleteId: athlete2.id,
        actualStatus: 'PRESENT',
        confirmedBy: null,
      }),
      '23514',
      'ck_session_attendances_confirmation',
    );

    // INT-TR-12: rsvp_status GOING without rsvp_at
    await expectPgError(
      insertSessionAttendance(ds, {
        sessionId: session.id,
        athleteId: athlete2.id,
        rsvpStatus: 'GOING',
        rsvpAt: null,
      }),
      '23514',
      'ck_session_attendances_rsvp_at',
    );

    // INT-TR-14: unknown athlete_id
    await expectPgError(
      insertSessionAttendance(ds, {
        sessionId: session.id,
        athleteId: randomUUID(),
      }),
      '23503',
      'fk_session_attendances_athlete',
    );
  });

  it('[INT-TR-15] should verify analytical indexes, both simple & composite cycle FKs in pg_constraint, and absence of persisted srpe column (3NF)', async () => {
    const indexes: Array<{ indexname: string }> = await ds.query(
      `SELECT indexname
       FROM pg_indexes
       WHERE schemaname = 'training'`,
    );
    const indexNames = indexes.map((i) => i.indexname);
    expect(indexNames).toEqual(
      expect.arrayContaining([
        'ix_training_cycles_org_start',
        'ix_training_cycles_created_by',
        'ix_training_sessions_org_scheduled',
        'ix_training_sessions_created_by_scheduled',
        'ix_training_sessions_cycle',
        'ix_training_sessions_track',
        'ix_session_attendances_athlete',
      ]),
    );

    const fks: Array<{ conname: string }> = await ds.query(
      `SELECT c.conname
       FROM pg_constraint c
       JOIN pg_namespace n ON n.oid = c.connamespace
       WHERE n.nspname = 'training' AND c.contype = 'f'`,
    );
    expect(fks.map((f) => f.conname)).toEqual(
      expect.arrayContaining([
        'fk_training_sessions_cycle',
        'fk_training_sessions_cycle_org',
      ]),
    );

    const srpeCols: Array<{ column_name: string }> = await ds.query(
      `SELECT column_name
       FROM information_schema.columns
       WHERE table_schema = 'training' AND lower(column_name) LIKE '%srpe%'`,
    );
    expect(srpeCols).toHaveLength(0);
  });
});
