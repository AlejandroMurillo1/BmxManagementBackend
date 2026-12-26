import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTrainingTables1765000300000 implements MigrationInterface {
  name = 'CreateTrainingTables1765000300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE training.training_cycles (
        id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id  uuid         NULL,
        name             varchar(120) NOT NULL,
        start_date       date         NOT NULL,
        end_date         date         NOT NULL,
        notes            text         NULL,
        created_by       uuid         NOT NULL,
        created_at       timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT uq_training_cycles_id_org UNIQUE (id, organization_id),
        CONSTRAINT fk_training_cycles_organization FOREIGN KEY (organization_id)
          REFERENCES iam.organizations(id) ON DELETE RESTRICT,
        CONSTRAINT fk_training_cycles_created_by FOREIGN KEY (created_by)
          REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_training_cycles_name_not_blank CHECK (length(btrim(name)) > 0),
        CONSTRAINT ck_training_cycles_dates CHECK (end_date >= start_date)
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_training_cycles_org_start
        ON training.training_cycles (organization_id, start_date DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_training_cycles_created_by
        ON training.training_cycles (created_by);
    `);

    await queryRunner.query(`
      CREATE TABLE training.training_sessions (
        id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id   uuid         NULL,
        cycle_id          uuid         NULL,
        track_id          uuid         NULL,
        title             varchar(150) NOT NULL,
        session_type      varchar(12)  NOT NULL,
        scheduled_at      timestamptz  NOT NULL,
        duration_minutes  integer      NULL,
        visibility        varchar(12)  NOT NULL,
        status            varchar(12)  NOT NULL DEFAULT 'SCHEDULED',
        plan_notes        text         NULL,
        coach_summary     text         NULL,
        created_by        uuid         NOT NULL,
        created_at        timestamptz  NOT NULL DEFAULT now(),
        updated_at        timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT fk_training_sessions_organization FOREIGN KEY (organization_id)
          REFERENCES iam.organizations(id) ON DELETE RESTRICT,
        CONSTRAINT fk_training_sessions_cycle FOREIGN KEY (cycle_id)
          REFERENCES training.training_cycles(id) ON DELETE RESTRICT,
        CONSTRAINT fk_training_sessions_cycle_org FOREIGN KEY (cycle_id, organization_id)
          REFERENCES training.training_cycles(id, organization_id) ON DELETE RESTRICT,
        CONSTRAINT fk_training_sessions_created_by FOREIGN KEY (created_by)
          REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_training_sessions_title_not_blank CHECK (length(btrim(title)) > 0),
        CONSTRAINT ck_training_sessions_type CHECK (
          session_type IN ('TRACK','GATE_START','SPRINTS','TIME_TRIAL','OTHER')
        ),
        CONSTRAINT ck_training_sessions_visibility CHECK (
          visibility IN ('ORGANIZATION','PRIVATE')
        ),
        CONSTRAINT ck_training_sessions_status CHECK (
          status IN ('SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED')
        ),
        CONSTRAINT ck_training_sessions_duration CHECK (
          duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 600
        ),
        CONSTRAINT ck_training_sessions_autonomous_private CHECK (
          organization_id IS NOT NULL OR visibility = 'PRIVATE'
        )
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_training_sessions_org_scheduled
        ON training.training_sessions (organization_id, scheduled_at DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_training_sessions_created_by_scheduled
        ON training.training_sessions (created_by, scheduled_at DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_training_sessions_cycle
        ON training.training_sessions (cycle_id);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_training_sessions_track
        ON training.training_sessions (track_id);
    `);

    await queryRunner.query(`
      CREATE TABLE training.session_attendances (
        id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        session_id     uuid        NOT NULL,
        athlete_id     uuid        NOT NULL,
        rsvp_status    varchar(10) NOT NULL DEFAULT 'PENDING',
        rsvp_at        timestamptz NULL,
        actual_status  varchar(10) NULL,
        rpe_fatigue    integer     NULL,
        athlete_notes  text        NULL,
        confirmed_by   uuid        NULL,
        updated_at     timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_session_attendances_session_athlete UNIQUE (session_id, athlete_id),
        CONSTRAINT fk_session_attendances_session FOREIGN KEY (session_id)
          REFERENCES training.training_sessions(id) ON DELETE RESTRICT,
        CONSTRAINT fk_session_attendances_athlete FOREIGN KEY (athlete_id)
          REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT fk_session_attendances_confirmed_by FOREIGN KEY (confirmed_by)
          REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_session_attendances_rsvp CHECK (
          rsvp_status IN ('PENDING','GOING','NOT_GOING')
        ),
        CONSTRAINT ck_session_attendances_rsvp_at CHECK (
          rsvp_status = 'PENDING' OR rsvp_at IS NOT NULL
        ),
        CONSTRAINT ck_session_attendances_actual CHECK (
          actual_status IS NULL OR actual_status IN ('PRESENT','ABSENT','INJURED','EXCUSED')
        ),
        CONSTRAINT ck_session_attendances_confirmation CHECK (
          (actual_status IS NULL) = (confirmed_by IS NULL)
        ),
        CONSTRAINT ck_session_attendances_rpe_range CHECK (
          rpe_fatigue IS NULL OR rpe_fatigue BETWEEN 1 AND 10
        ),
        CONSTRAINT ck_session_attendances_rpe_requires_present CHECK (
          rpe_fatigue IS NULL OR (actual_status IS NOT NULL AND actual_status = 'PRESENT')
        ),
        CONSTRAINT ck_session_attendances_notes_length CHECK (
          athlete_notes IS NULL OR length(athlete_notes) <= 1000
        )
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_session_attendances_athlete
        ON training.session_attendances (athlete_id, session_id);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE training.session_attendances;');
    await queryRunner.query('DROP TABLE training.training_sessions;');
    await queryRunner.query('DROP TABLE training.training_cycles;');
  }
}
