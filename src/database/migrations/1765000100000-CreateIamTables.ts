import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateIamTables1765000100000 implements MigrationInterface {
  name = 'CreateIamTables1765000100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE iam.users (
        id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email          varchar(254) NOT NULL,
        password_hash  varchar(255) NOT NULL,
        first_name     varchar(100) NOT NULL,
        last_name      varchar(100) NOT NULL,
        is_active      boolean      NOT NULL DEFAULT true,
        created_at     timestamptz  NOT NULL DEFAULT now(),
        updated_at     timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT uq_users_email UNIQUE (email),
        CONSTRAINT ck_users_email_lowercase CHECK (email = lower(email)),
        CONSTRAINT ck_users_names_not_blank CHECK (length(btrim(first_name)) > 0 AND length(btrim(last_name)) > 0)
      );
    `);

    await queryRunner.query(`
      CREATE TABLE iam.athlete_profiles (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     uuid        NOT NULL,
        birth_date  date        NULL,
        gender      varchar(10) NULL,
        category    varchar(50) NULL,
        created_at  timestamptz NOT NULL DEFAULT now(),
        updated_at  timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_athlete_profiles_user UNIQUE (user_id),
        CONSTRAINT fk_athlete_profiles_user FOREIGN KEY (user_id) REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_athlete_profiles_gender CHECK (gender IS NULL OR gender IN ('MALE','FEMALE','OTHER')),
        CONSTRAINT ck_athlete_profiles_birth_date CHECK (birth_date IS NULL OR birth_date >= DATE '1900-01-01')
      );
    `);

    await queryRunner.query(`
      CREATE TABLE iam.organizations (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name        varchar(120) NOT NULL,
        type        varchar(10)  NOT NULL,
        city        varchar(100) NULL,
        is_active   boolean      NOT NULL DEFAULT true,
        created_by  uuid         NOT NULL,
        created_at  timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT fk_organizations_created_by FOREIGN KEY (created_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_organizations_type CHECK (type IN ('CLUB','SELECTION')),
        CONSTRAINT ck_organizations_name_not_blank CHECK (length(btrim(name)) >= 2)
      );
    `);
    await queryRunner.query(
      'CREATE INDEX ix_organizations_created_by ON iam.organizations (created_by);',
    );

    await queryRunner.query(`
      CREATE TABLE iam.organization_memberships (
        id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id          uuid        NOT NULL,
        organization_id  uuid        NOT NULL,
        role             varchar(10) NOT NULL,
        status           varchar(10) NOT NULL DEFAULT 'ACTIVE',
        joined_at        timestamptz NOT NULL DEFAULT now(),
        updated_by       uuid        NULL,
        CONSTRAINT uq_memberships_user_org_role UNIQUE (user_id, organization_id, role),
        CONSTRAINT fk_memberships_user FOREIGN KEY (user_id) REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT fk_memberships_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
        CONSTRAINT fk_memberships_updated_by FOREIGN KEY (updated_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_memberships_role CHECK (role IN ('ATHLETE','COACH','PRESIDENT')),
        CONSTRAINT ck_memberships_status CHECK (status IN ('ACTIVE','REVOKED','LEFT'))
      );
    `);
    await queryRunner.query(
      'CREATE INDEX ix_memberships_org_role_status ON iam.organization_memberships (organization_id, role, status);',
    );
    await queryRunner.query(
      'CREATE INDEX ix_memberships_user_status ON iam.organization_memberships (user_id, status);',
    );

    await queryRunner.query(`
      CREATE TABLE iam.invitations (
        id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id  uuid         NOT NULL,
        invited_email    varchar(254) NOT NULL,
        target_role      varchar(10)  NOT NULL,
        token            varchar(64)  NOT NULL,
        status           varchar(10)  NOT NULL DEFAULT 'PENDING',
        expires_at       timestamptz  NOT NULL,
        invited_by       uuid         NOT NULL,
        created_at       timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT uq_invitations_token UNIQUE (token),
        CONSTRAINT fk_invitations_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
        CONSTRAINT fk_invitations_invited_by FOREIGN KEY (invited_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_invitations_email_lowercase CHECK (invited_email = lower(invited_email)),
        CONSTRAINT ck_invitations_target_role CHECK (target_role IN ('ATHLETE','COACH','PRESIDENT')),
        CONSTRAINT ck_invitations_status CHECK (status IN ('PENDING','ACCEPTED','REVOKED','EXPIRED')),
        CONSTRAINT ck_invitations_token_format CHECK (token ~ '^[0-9a-f]{64}$'),
        CONSTRAINT ck_invitations_expiry CHECK (expires_at > created_at)
      );
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_invitations_one_pending
        ON iam.invitations (organization_id, invited_email, target_role)
        WHERE status = 'PENDING';
    `);
    await queryRunner.query(
      'CREATE INDEX ix_invitations_org_status ON iam.invitations (organization_id, status);',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE iam.invitations;');
    await queryRunner.query('DROP TABLE iam.organization_memberships;');
    await queryRunner.query('DROP TABLE iam.organizations;');
    await queryRunner.query('DROP TABLE iam.athlete_profiles;');
    await queryRunner.query('DROP TABLE iam.users;');
  }
}
