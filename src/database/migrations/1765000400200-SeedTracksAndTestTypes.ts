import type { MigrationInterface, QueryRunner } from 'typeorm';

const SEEDED_COLOMBIA_TRACK_IDS = [
  '20000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000004',
] as const;

const SEEDED_GLOBAL_TEST_TYPE_IDS = [
  '30000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000002',
  '30000000-0000-4000-8000-000000000003',
  '30000000-0000-4000-8000-000000000004',
] as const;

export class SeedTracksAndTestTypes1765000400200 implements MigrationInterface {
  name = 'SeedTracksAndTestTypes1765000400200';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO timetrials.tracks (id, name, city, length_meters, surface_type, is_verified, created_by)
      VALUES
        ('20000000-0000-4000-8000-000000000001', 'Pista Challenger Cali', 'Cali', NULL, NULL, true, NULL),
        ('20000000-0000-4000-8000-000000000002', 'Pista Supercross Mariana Pajón', 'Medellín', NULL, NULL, true, NULL),
        ('20000000-0000-4000-8000-000000000003', 'Pista PRD Bogotá', 'Bogotá', NULL, NULL, true, NULL),
        ('20000000-0000-4000-8000-000000000004', 'Pista Peñamonte', 'Ubaté', NULL, NULL, true, NULL);
    `);

    await queryRunner.query(`
      INSERT INTO timetrials.test_types (id, organization_id, name, category, distance_meters, is_system_default)
      VALUES
        ('30000000-0000-4000-8000-000000000001', NULL, 'Vuelta Completa', 'FULL_LAP', NULL, true),
        ('30000000-0000-4000-8000-000000000002', NULL, 'Holeshot', 'HOLESHOT', NULL, true),
        ('30000000-0000-4000-8000-000000000003', NULL, 'Primera Recta', 'STRAIGHT', NULL, true),
        ('30000000-0000-4000-8000-000000000004', NULL, 'Salida de Partidor', 'GATE_START', NULL, true);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DELETE FROM timetrials.test_types WHERE id = ANY($1::uuid[]);',
      [SEEDED_GLOBAL_TEST_TYPE_IDS],
    );
    await queryRunner.query(
      'DELETE FROM timetrials.tracks WHERE id = ANY($1::uuid[]);',
      [SEEDED_COLOMBIA_TRACK_IDS],
    );
  }
}
