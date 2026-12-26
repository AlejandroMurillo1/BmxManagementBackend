import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTimeTrialsTables1765000400000 implements MigrationInterface {
  name = 'CreateTimeTrialsTables1765000400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE timetrials.tracks (
        id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name           varchar(120) NOT NULL,
        city           varchar(100) NOT NULL,
        length_meters  integer      NULL,
        surface_type   varchar(12)  NULL,
        is_verified    boolean      NOT NULL DEFAULT false,
        created_by     uuid         NULL,
        created_at     timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT fk_tracks_created_by FOREIGN KEY (created_by)
          REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_tracks_name_not_blank CHECK (length(btrim(name)) >= 2),
        CONSTRAINT ck_tracks_city_not_blank CHECK (length(btrim(city)) >= 2),
        CONSTRAINT ck_tracks_length CHECK (
          length_meters IS NULL OR length_meters BETWEEN 50 AND 1000
        ),
        CONSTRAINT ck_tracks_surface CHECK (
          surface_type IS NULL OR surface_type IN ('SOILTAC','DIRT','ASPHALT','MIXED')
        )
      );
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_tracks_name_city_ci
        ON timetrials.tracks (lower(btrim(name)), lower(btrim(city)));
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tracks_verified_city
        ON timetrials.tracks (is_verified, city);
    `);

    await queryRunner.query(`
      CREATE TABLE timetrials.test_types (
        id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id    uuid        NULL,
        name               varchar(80) NOT NULL,
        category           varchar(16) NOT NULL,
        distance_meters    integer     NULL,
        is_system_default  boolean     NOT NULL DEFAULT false,
        CONSTRAINT fk_test_types_organization FOREIGN KEY (organization_id)
          REFERENCES iam.organizations(id) ON DELETE RESTRICT,
        CONSTRAINT ck_test_types_name_not_blank CHECK (length(btrim(name)) >= 2),
        CONSTRAINT ck_test_types_category CHECK (
          category IN ('FULL_LAP','STRAIGHT','HOLESHOT','GATE_START','SPRINT','OTHER')
        ),
        CONSTRAINT ck_test_types_distance CHECK (
          distance_meters IS NULL OR distance_meters BETWEEN 1 AND 2000
        ),
        CONSTRAINT ck_test_types_default_scope CHECK (
          NOT is_system_default OR organization_id IS NULL
        )
      );
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_test_types_global_name_ci
        ON timetrials.test_types (lower(btrim(name)))
        WHERE organization_id IS NULL;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_test_types_org_name_ci
        ON timetrials.test_types (organization_id, lower(btrim(name)))
        WHERE organization_id IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX ix_test_types_org
        ON timetrials.test_types (organization_id);
    `);

    await queryRunner.query(`
      CREATE TABLE timetrials.time_trial_blocks (
        id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        session_id       uuid        NOT NULL,
        test_type_id     uuid        NOT NULL,
        track_condition  varchar(10) NOT NULL,
        wind_condition   varchar(12) NULL,
        timing_method    varchar(20) NOT NULL,
        has_rivals       boolean     NOT NULL DEFAULT false,
        notes            text        NULL,
        created_by       uuid        NOT NULL,
        created_at       timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_tt_blocks_session FOREIGN KEY (session_id)
          REFERENCES training.training_sessions(id) ON DELETE RESTRICT,
        CONSTRAINT fk_tt_blocks_test_type FOREIGN KEY (test_type_id)
          REFERENCES timetrials.test_types(id) ON DELETE RESTRICT,
        CONSTRAINT fk_tt_blocks_created_by FOREIGN KEY (created_by)
          REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_tt_blocks_track_condition CHECK (
          track_condition IN ('DRY','WET','MUDDY','LOOSE')
        ),
        CONSTRAINT ck_tt_blocks_wind_condition CHECK (
          wind_condition IS NULL OR wind_condition IN ('NONE','HEADWIND','TAILWIND','CROSSWIND')
        ),
        CONSTRAINT ck_tt_blocks_timing_method CHECK (
          timing_method IN ('PHOTOCELL','MANUAL_STOPWATCH','TRANSPONDER')
        )
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tt_blocks_session
        ON timetrials.time_trial_blocks (session_id);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tt_blocks_test_type
        ON timetrials.time_trial_blocks (test_type_id);
    `);

    await queryRunner.query(`
      CREATE TABLE timetrials.time_trial_rounds (
        id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        block_id             uuid         NOT NULL,
        athlete_id           uuid         NOT NULL,
        round_number         integer      NOT NULL,
        time_ms              integer      NOT NULL,
        reaction_time_ms     integer      NULL,
        rest_seconds         integer      NULL,
        splits               jsonb        NULL,
        bike_setup_id        uuid         NULL,
        bike_snapshot        jsonb        NOT NULL,
        is_valid             boolean      NOT NULL DEFAULT true,
        invalidation_reason  varchar(255) NULL,
        visibility           varchar(12)  NOT NULL,
        recorded_at          timestamptz  NOT NULL,
        recorded_by          uuid         NOT NULL,
        created_at           timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT fk_tt_rounds_block FOREIGN KEY (block_id)
          REFERENCES timetrials.time_trial_blocks(id) ON DELETE RESTRICT,
        CONSTRAINT fk_tt_rounds_athlete FOREIGN KEY (athlete_id)
          REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT fk_tt_rounds_bike_setup FOREIGN KEY (bike_setup_id)
          REFERENCES equipment.bike_setups(id) ON DELETE RESTRICT,
        CONSTRAINT fk_tt_rounds_recorded_by FOREIGN KEY (recorded_by)
          REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT uq_tt_rounds_block_athlete_round UNIQUE (block_id, athlete_id, round_number),
        CONSTRAINT ck_tt_rounds_round_number CHECK (round_number >= 1),
        CONSTRAINT ck_tt_rounds_time_ms CHECK (time_ms > 0),
        CONSTRAINT ck_tt_rounds_reaction_time_ms CHECK (
          reaction_time_ms IS NULL OR reaction_time_ms > 0
        ),
        CONSTRAINT ck_tt_rounds_rest_seconds CHECK (
          rest_seconds IS NULL OR rest_seconds >= 0
        ),
        CONSTRAINT ck_tt_rounds_visibility CHECK (
          visibility IN ('ORGANIZATION','PRIVATE')
        ),
        CONSTRAINT ck_tt_rounds_invalidation CHECK (
          (is_valid = true AND invalidation_reason IS NULL) OR
          (is_valid = false AND invalidation_reason IS NOT NULL AND length(btrim(invalidation_reason)) > 0)
        )
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tt_rounds_athlete_recorded
        ON timetrials.time_trial_rounds (athlete_id, recorded_at DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tt_rounds_athlete_valid_time
        ON timetrials.time_trial_rounds (athlete_id, time_ms ASC)
        WHERE is_valid = true;
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tt_rounds_block_athlete_round
        ON timetrials.time_trial_rounds (block_id, athlete_id, round_number ASC);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tt_rounds_valid_visibility
        ON timetrials.time_trial_rounds (visibility, block_id, time_ms ASC)
        WHERE is_valid = true;
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION timetrials.enforce_round_immutability()
      RETURNS trigger AS $$
      BEGIN
        IF TG_OP = 'DELETE' THEN
          RAISE EXCEPTION 'time_trial_rounds rows cannot be deleted'
            USING ERRCODE = 'P0001';
        END IF;

        IF (
          NEW.id IS DISTINCT FROM OLD.id OR
          NEW.block_id IS DISTINCT FROM OLD.block_id OR
          NEW.athlete_id IS DISTINCT FROM OLD.athlete_id OR
          NEW.round_number IS DISTINCT FROM OLD.round_number OR
          NEW.time_ms IS DISTINCT FROM OLD.time_ms OR
          NEW.reaction_time_ms IS DISTINCT FROM OLD.reaction_time_ms OR
          NEW.rest_seconds IS DISTINCT FROM OLD.rest_seconds OR
          NEW.splits IS DISTINCT FROM OLD.splits OR
          NEW.bike_setup_id IS DISTINCT FROM OLD.bike_setup_id OR
          NEW.bike_snapshot IS DISTINCT FROM OLD.bike_snapshot OR
          NEW.visibility IS DISTINCT FROM OLD.visibility OR
          NEW.recorded_at IS DISTINCT FROM OLD.recorded_at OR
          NEW.recorded_by IS DISTINCT FROM OLD.recorded_by OR
          NEW.created_at IS DISTINCT FROM OLD.created_at
        ) THEN
          RAISE EXCEPTION 'time_trial_rounds immutable fields cannot be modified'
            USING ERRCODE = 'P0001';
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await queryRunner.query(`
      CREATE TRIGGER trg_tt_rounds_immutability
        BEFORE UPDATE OR DELETE ON timetrials.time_trial_rounds
        FOR EACH ROW EXECUTE FUNCTION timetrials.enforce_round_immutability();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP TRIGGER IF EXISTS trg_tt_rounds_immutability ON timetrials.time_trial_rounds;',
    );
    await queryRunner.query(
      'DROP FUNCTION IF EXISTS timetrials.enforce_round_immutability();',
    );
    await queryRunner.query('DROP TABLE timetrials.time_trial_rounds;');
    await queryRunner.query('DROP TABLE timetrials.time_trial_blocks;');
    await queryRunner.query('DROP TABLE timetrials.test_types;');
    await queryRunner.query('DROP TABLE timetrials.tracks;');
  }
}
