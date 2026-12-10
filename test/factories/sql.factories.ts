import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

export async function insertUser(
  ds: DataSource,
  overrides: Partial<{
    id: string;
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  }> = {},
): Promise<{ id: string; email: string }> {
  const id = overrides.id ?? randomUUID();
  const email = overrides.email ?? `user-${id.slice(0, 8)}@bmx.co`;
  await ds.query(
    `INSERT INTO iam.users (id, email, password_hash, first_name, last_name, is_active)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      email,
      overrides.passwordHash ?? '$argon2id$v=19$hash',
      overrides.firstName ?? 'Rider',
      overrides.lastName ?? 'Test',
      overrides.isActive ?? true,
    ],
  );
  return { id, email };
}

export async function insertAthleteProfile(
  ds: DataSource,
  overrides: {
    id?: string;
    userId: string;
    birthDate?: string | null;
    gender?: string | null;
    category?: string | null;
  },
): Promise<{ id: string; userId: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO iam.athlete_profiles (id, user_id, birth_date, gender, category)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      id,
      overrides.userId,
      overrides.birthDate ?? null,
      overrides.gender ?? null,
      overrides.category ?? null,
    ],
  );
  return { id, userId: overrides.userId };
}

export async function insertOrganization(
  ds: DataSource,
  overrides: {
    id?: string;
    name?: string;
    type?: 'CLUB' | 'SELECTION';
    city?: string | null;
    isActive?: boolean;
    createdBy: string;
  },
): Promise<{ id: string; type: 'CLUB' | 'SELECTION' }> {
  const id = overrides.id ?? randomUUID();
  const type = overrides.type ?? 'CLUB';
  await ds.query(
    `INSERT INTO iam.organizations (id, name, type, city, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      overrides.name ?? `Org ${id.slice(0, 8)}`,
      type,
      overrides.city ?? 'Medellín',
      overrides.isActive ?? true,
      overrides.createdBy,
    ],
  );
  return { id, type };
}

export async function insertMembership(
  ds: DataSource,
  overrides: {
    id?: string;
    userId: string;
    organizationId: string;
    role: 'ATHLETE' | 'COACH' | 'PRESIDENT';
    status?: 'ACTIVE' | 'REVOKED' | 'LEFT';
    joinedAt?: Date;
    updatedBy?: string | null;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO iam.organization_memberships (id, user_id, organization_id, role, status, joined_at, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      overrides.userId,
      overrides.organizationId,
      overrides.role,
      overrides.status ?? 'ACTIVE',
      overrides.joinedAt ?? new Date(),
      overrides.updatedBy ?? null,
    ],
  );
  return { id };
}

export async function insertInvitation(
  ds: DataSource,
  overrides: {
    id?: string;
    organizationId: string;
    invitedEmail: string;
    targetRole: 'ATHLETE' | 'COACH' | 'PRESIDENT';
    token?: string;
    status?: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
    expiresAt?: Date;
    invitedBy: string;
  },
): Promise<{ id: string; token: string }> {
  const id = overrides.id ?? randomUUID();
  const token = overrides.token ?? id.replace(/-/g, '').repeat(2);
  await ds.query(
    `INSERT INTO iam.invitations (id, organization_id, invited_email, target_role, token, status, expires_at, invited_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      overrides.organizationId,
      overrides.invitedEmail,
      overrides.targetRole,
      token,
      overrides.status ?? 'PENDING',
      overrides.expiresAt ?? new Date(Date.now() + 7 * 86_400_000),
      overrides.invitedBy,
    ],
  );
  return { id, token };
}
