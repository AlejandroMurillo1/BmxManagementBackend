import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import {
  insertAthleteProfile,
  insertInvitation,
  insertMembership,
  insertOrganization,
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

describe('IAM PostgreSQL 3NF Schema & Constraints (Integration)', () => {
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

  it('[INT-IAM-01] should reject duplicate user email with 23505 uq_users_email', async () => {
    await insertUser(ds, { email: 'dup@bmx.co' });
    await expectPgError(insertUser(ds, { email: 'dup@bmx.co' }), '23505', 'uq_users_email');
  });

  it('[INT-IAM-02] should reject uppercase characters in users.email with 23514 ck_users_email_lowercase', async () => {
    await expectPgError(
      insertUser(ds, { email: 'Upper@bmx.co' }),
      '23514',
      'ck_users_email_lowercase',
    );
  });

  it('[INT-IAM-03] should reject NULL user_id on athlete_profiles with 23502', async () => {
    await expectPgError(
      ds.query('INSERT INTO iam.athlete_profiles (id, user_id) VALUES ($1, NULL)', [
        randomUUID(),
      ]),
      '23502',
    );
  });

  it('[INT-IAM-04] should reject second athlete_profile for same user with 23505 uq_athlete_profiles_user', async () => {
    const user = await insertUser(ds);
    await insertAthleteProfile(ds, { userId: user.id });
    await expectPgError(
      insertAthleteProfile(ds, { userId: user.id }),
      '23505',
      'uq_athlete_profiles_user',
    );
  });

  it('[INT-IAM-05] should reject athlete_profile referencing non-existent user with 23503 fk_athlete_profiles_user', async () => {
    await expectPgError(
      insertAthleteProfile(ds, { userId: randomUUID() }),
      '23503',
      'fk_athlete_profiles_user',
    );
  });

  it('[INT-IAM-06] should enforce CHECK constraints on gender, organization type, membership role and status', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });

    await expectPgError(
      insertAthleteProfile(ds, { userId: user.id, gender: 'X' }),
      '23514',
      'ck_athlete_profiles_gender',
    );
    await expectPgError(
      ds.query(
        'INSERT INTO iam.organizations (id, name, type, created_by) VALUES ($1, $2, $3, $4)',
        [randomUUID(), 'Team X', 'TEAM', user.id],
      ),
      '23514',
      'ck_organizations_type',
    );
    await expectPgError(
      ds.query(
        'INSERT INTO iam.organization_memberships (id, user_id, organization_id, role, status) VALUES ($1, $2, $3, $4, $5)',
        [randomUUID(), user.id, org.id, 'ADMIN', 'ACTIVE'],
      ),
      '23514',
      'ck_memberships_role',
    );
    await expectPgError(
      ds.query(
        'INSERT INTO iam.organization_memberships (id, user_id, organization_id, role, status) VALUES ($1, $2, $3, $4, $5)',
        [randomUUID(), user.id, org.id, 'ATHLETE', 'DELETED'],
      ),
      '23514',
      'ck_memberships_status',
    );
  });

  it('[INT-IAM-07] should allow same user to hold both COACH and ATHLETE roles in the same organization', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });

    await insertMembership(ds, { userId: user.id, organizationId: org.id, role: 'COACH' });
    await insertMembership(ds, { userId: user.id, organizationId: org.id, role: 'ATHLETE' });

    const rows = await ds.query(
      'SELECT role FROM iam.organization_memberships WHERE user_id = $1 AND organization_id = $2 ORDER BY role ASC',
      [user.id, org.id],
    );
    expect(rows).toEqual([{ role: 'ATHLETE' }, { role: 'COACH' }]);
  });

  it('[INT-IAM-08] should reject duplicate (user, org, role) with 23505 uq_memberships_user_org_role', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });
    await insertMembership(ds, { userId: user.id, organizationId: org.id, role: 'ATHLETE' });

    await expectPgError(
      insertMembership(ds, { userId: user.id, organizationId: org.id, role: 'ATHLETE' }),
      '23505',
      'uq_memberships_user_org_role',
    );
  });

  it('[INT-IAM-09] should reject two PENDING invitations for same (org, email, role) via partial unique index', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });

    await insertInvitation(ds, {
      organizationId: org.id,
      invitedEmail: 'a@bmx.co',
      targetRole: 'ATHLETE',
      invitedBy: user.id,
    });

    await expectPgError(
      insertInvitation(ds, {
        organizationId: org.id,
        invitedEmail: 'a@bmx.co',
        targetRole: 'ATHLETE',
        invitedBy: user.id,
      }),
      '23505',
      'uq_invitations_one_pending',
    );
  });

  it('[INT-IAM-10] should allow a new PENDING invitation when prior invitation for same (org, email, role) is REVOKED', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });

    await insertInvitation(ds, {
      organizationId: org.id,
      invitedEmail: 'a@bmx.co',
      targetRole: 'ATHLETE',
      status: 'REVOKED',
      invitedBy: user.id,
    });

    await expect(
      insertInvitation(ds, {
        organizationId: org.id,
        invitedEmail: 'a@bmx.co',
        targetRole: 'ATHLETE',
        status: 'PENDING',
        invitedBy: user.id,
      }),
    ).resolves.toBeDefined();
  });

  it('[INT-IAM-11] should reject non-hex64 token or expires_at <= created_at on invitations with 23514', async () => {
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });

    await expectPgError(
      insertInvitation(ds, {
        organizationId: org.id,
        invitedEmail: 'a@bmx.co',
        targetRole: 'ATHLETE',
        token: 'not-sha256',
        invitedBy: user.id,
      }),
      '23514',
      'ck_invitations_token_format',
    );

    await expectPgError(
      insertInvitation(ds, {
        organizationId: org.id,
        invitedEmail: 'b@bmx.co',
        targetRole: 'ATHLETE',
        expiresAt: new Date('2020-01-01T00:00:00.000Z'),
        invitedBy: user.id,
      }),
      '23514',
      'ck_invitations_expiry',
    );
  });

  it('[INT-IAM-12] should RESTRICT deleting a user who has memberships (preserving sports audit trail)', async () => {
    const president = await insertUser(ds);
    const member = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: president.id });
    await insertMembership(ds, { userId: member.id, organizationId: org.id, role: 'ATHLETE' });

    await expectPgError(
      ds.query('DELETE FROM iam.users WHERE id = $1', [member.id]),
      '23503',
    );
  });

  it('[INT-IAM-13] should create composite analytical/lookup indexes in pg_indexes', async () => {
    const rows: Array<{ indexname: string }> = await ds.query(
      `SELECT indexname
       FROM pg_indexes
       WHERE schemaname = 'iam'
         AND indexname IN (
           'ix_memberships_org_role_status',
           'ix_memberships_user_status',
           'ix_invitations_org_status',
           'ix_organizations_created_by'
         )
       ORDER BY indexname ASC`,
    );

    expect(rows.map((r) => r.indexname)).toEqual([
      'ix_invitations_org_status',
      'ix_memberships_org_role_status',
      'ix_memberships_user_status',
      'ix_organizations_created_by',
    ]);
  });
});
