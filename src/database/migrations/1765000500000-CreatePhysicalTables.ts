import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePhysicalTables1765000500000 implements MigrationInterface {
  name = 'CreatePhysicalTables1765000500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE physical.exercises (
        id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id    uuid        NULL,
        name               varchar(80) NOT NULL,
        category           varchar(16) NOT NULL,
        is_system_default  boolean     NOT NULL DEFAULT false,
        CONSTRAINT fk_exercises_organization
          FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
        CONSTRAINT ck_exercises_name_not_blank
          CHECK (length(btrim(name)) >= 2),
        CONSTRAINT ck_exercises_category
          CHECK (category IN ('STRENGTH', 'POWER', 'PLYOMETRICS', 'CORE', 'OTHER')),
        CONSTRAINT ck_exercises_default_scope
          CHECK (NOT is_system_default OR organization_id IS NULL)
      );
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_exercises_global_name_ci
        ON physical.exercises (lower(btrim(name)))
        WHERE organization_id IS NULL;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_exercises_org_name_ci
        ON physical.exercises (organization_id, lower(btrim(name)))
        WHERE organization_id IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX ix_exercises_org
        ON physical.exercises (organization_id);
    `);

    await queryRunner.query(`
      CREATE TABLE physical.one_rm_records (
        id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
        athlete_id          uuid         NOT NULL,
        exercise_id         uuid         NOT NULL,
        weight_kg           numeric(6,2) NOT NULL,
        measurement_method  varchar(16)  NOT NULL,
        is_verified         boolean      NOT NULL DEFAULT false,
        recorded_at         date         NOT NULL,
        recorded_by         uuid         NOT NULL,
        notes               text         NULL,
        created_at          timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT fk_one_rm_athlete
          FOREIGN KEY (athlete_id) REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT fk_one_rm_exercise
          FOREIGN KEY (exercise_id) REFERENCES physical.exercises(id) ON DELETE RESTRICT,
        CONSTRAINT fk_one_rm_recorded_by
          FOREIGN KEY (recorded_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_one_rm_weight_kg
          CHECK (weight_kg > 0 AND weight_kg <= 500),
        CONSTRAINT ck_one_rm_method
          CHECK (measurement_method IN ('ENCODER', 'DIRECT_TEST', 'ESTIMATED')),
        CONSTRAINT ck_one_rm_recorded_at
          CHECK (recorded_at >= DATE '2000-01-01')
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_one_rm_athlete_exercise_date
        ON physical.one_rm_records (athlete_id, exercise_id, recorded_at DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX ix_one_rm_athlete_date
        ON physical.one_rm_records (athlete_id, recorded_at DESC);
    `);

    await queryRunner.query(`
      CREATE TABLE physical.body_measurements (
        id             uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
        athlete_id     uuid         NOT NULL,
        weight_kg      numeric(5,2) NOT NULL,
        height_cm      numeric(5,2) NULL,
        body_fat_pct   numeric(4,2) NULL,
        extra_metrics  jsonb        NULL,
        recorded_at    date         NOT NULL,
        recorded_by    uuid         NOT NULL,
        created_at     timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT fk_body_measurements_athlete
          FOREIGN KEY (athlete_id) REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT fk_body_measurements_recorded_by
          FOREIGN KEY (recorded_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
        CONSTRAINT ck_body_measurements_weight_kg
          CHECK (weight_kg > 0 AND weight_kg <= 250),
        CONSTRAINT ck_body_measurements_height_cm
          CHECK (height_cm IS NULL OR height_cm BETWEEN 80 AND 250),
        CONSTRAINT ck_body_measurements_body_fat
          CHECK (body_fat_pct IS NULL OR body_fat_pct BETWEEN 2 AND 60),
        CONSTRAINT ck_body_measurements_recorded_at
          CHECK (recorded_at >= DATE '2000-01-01')
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_body_measurements_athlete_date
        ON physical.body_measurements (athlete_id, recorded_at DESC, created_at DESC);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS physical.body_measurements;');
    await queryRunner.query('DROP TABLE IF EXISTS physical.one_rm_records;');
    await queryRunner.query('DROP TABLE IF EXISTS physical.exercises;');
  }
}
