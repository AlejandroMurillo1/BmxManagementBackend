import type { MigrationInterface, QueryRunner } from 'typeorm';

const SEEDED_GLOBAL_EXERCISE_IDS = [
  '40000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000002',
  '40000000-0000-4000-8000-000000000003',
  '40000000-0000-4000-8000-000000000004',
  '40000000-0000-4000-8000-000000000005',
] as const;

export class SeedExercises1765000500100 implements MigrationInterface {
  name = 'SeedExercises1765000500100';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO physical.exercises (id, organization_id, name, category, is_system_default)
      VALUES
        ('40000000-0000-4000-8000-000000000001', NULL, 'Sentadilla Trasera', 'STRENGTH', true),
        ('40000000-0000-4000-8000-000000000002', NULL, 'Peso Muerto', 'STRENGTH', true),
        ('40000000-0000-4000-8000-000000000003', NULL, 'Hip Thrust', 'STRENGTH', true),
        ('40000000-0000-4000-8000-000000000004', NULL, 'Power Clean', 'POWER', true),
        ('40000000-0000-4000-8000-000000000005', NULL, 'Press Banca', 'STRENGTH', true);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DELETE FROM physical.exercises WHERE id = ANY($1::uuid[]);',
      [SEEDED_GLOBAL_EXERCISE_IDS],
    );
  }
}
