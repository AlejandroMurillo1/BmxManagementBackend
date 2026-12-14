import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEquipmentTables1765000200000 implements MigrationInterface {
  name = 'CreateEquipmentTables1765000200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE equipment.tire_specs (
        id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        brand                       varchar(60)  NOT NULL,
        model                       varchar(80)  NOT NULL,
        size_label                  varchar(20)  NOT NULL,
        effective_circumference_mm  numeric(7,2) NOT NULL,
        effective_diameter_in       numeric(5,2) NOT NULL,
        is_system_default           boolean      NOT NULL DEFAULT false,
        CONSTRAINT uq_tire_specs_brand_model_size UNIQUE (brand, model, size_label),
        CONSTRAINT ck_tire_specs_brand_model_not_blank CHECK (
          length(btrim(brand)) > 0 AND length(btrim(model)) > 0
        ),
        CONSTRAINT ck_tire_specs_size_label CHECK (size_label ~ '^(20|24) x [0-9]\\.[0-9]{2}$'),
        CONSTRAINT ck_tire_specs_circumference CHECK (effective_circumference_mm > 0),
        CONSTRAINT ck_tire_specs_diameter CHECK (effective_diameter_in > 0)
      );
    `);

    await queryRunner.query(`
      CREATE INDEX ix_tire_specs_size_label
        ON equipment.tire_specs (size_label);
    `);

    await queryRunner.query(`
      CREATE TABLE equipment.bike_setups (
        id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        athlete_id         uuid         NOT NULL,
        name               varchar(80)  NOT NULL,
        wheel_class        varchar(12)  NOT NULL,
        frame              varchar(80)  NULL,
        frame_size         varchar(20)  NULL,
        handlebar          varchar(80)  NULL,
        handlebar_rise_in  numeric(4,2) NULL,
        crank_length_mm    numeric(5,1) NOT NULL,
        chainring_teeth    integer      NOT NULL,
        rear_cog_teeth     integer      NOT NULL,
        rear_tire_id       uuid         NOT NULL,
        front_tire_id      uuid         NULL,
        default_psi_front  numeric(5,2) NULL,
        default_psi_rear   numeric(5,2) NULL,
        is_primary         boolean      NOT NULL DEFAULT false,
        is_active          boolean      NOT NULL DEFAULT true,
        created_at         timestamptz  NOT NULL DEFAULT now(),
        updated_at         timestamptz  NOT NULL DEFAULT now(),
        CONSTRAINT fk_bike_setups_athlete FOREIGN KEY (athlete_id)
          REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT fk_bike_setups_rear_tire FOREIGN KEY (rear_tire_id)
          REFERENCES equipment.tire_specs(id) ON DELETE RESTRICT,
        CONSTRAINT fk_bike_setups_front_tire FOREIGN KEY (front_tire_id)
          REFERENCES equipment.tire_specs(id) ON DELETE RESTRICT,
        CONSTRAINT ck_bike_setups_name_not_blank CHECK (length(btrim(name)) > 0),
        CONSTRAINT ck_bike_setups_wheel_class CHECK (wheel_class IN ('CLASS_20','CRUISER_24')),
        CONSTRAINT ck_bike_setups_crank CHECK (crank_length_mm > 0),
        CONSTRAINT ck_bike_setups_chainring CHECK (chainring_teeth > 0),
        CONSTRAINT ck_bike_setups_cog CHECK (rear_cog_teeth > 0),
        CONSTRAINT ck_bike_setups_rise CHECK (
          handlebar_rise_in IS NULL OR handlebar_rise_in BETWEEN 0 AND 15
        ),
        CONSTRAINT ck_bike_setups_psi CHECK (
          (default_psi_front IS NULL OR default_psi_front > 0) AND
          (default_psi_rear IS NULL OR default_psi_rear > 0)
        ),
        CONSTRAINT ck_bike_setups_primary_requires_active CHECK (NOT is_primary OR is_active)
      );
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_bike_setups_one_primary_per_athlete
        ON equipment.bike_setups (athlete_id)
        WHERE is_primary;
    `);

    await queryRunner.query(`
      CREATE INDEX ix_bike_setups_athlete_active
        ON equipment.bike_setups (athlete_id, is_active);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE equipment.bike_setups;');
    await queryRunner.query('DROP TABLE equipment.tire_specs;');
  }
}
