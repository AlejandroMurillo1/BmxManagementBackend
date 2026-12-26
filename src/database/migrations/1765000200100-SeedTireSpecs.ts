import type { MigrationInterface, QueryRunner } from 'typeorm';

const SEED_TIRE_IDS = [
  '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000005',
  '10000000-0000-4000-8000-000000000006',
  '10000000-0000-4000-8000-000000000007',
  '10000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000009',
  '10000000-0000-4000-8000-000000000010',
  '10000000-0000-4000-8000-000000000011',
  '10000000-0000-4000-8000-000000000012',
] as const;

export class SeedTireSpecs1765000200100 implements MigrationInterface {
  name = 'SeedTireSpecs1765000200100';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO equipment.tire_specs (
        id, brand, model, size_label, effective_circumference_mm, effective_diameter_in, is_system_default
      ) VALUES
        ('10000000-0000-4000-8000-000000000001', 'Tioga',    'Fastr X',      '20 x 1.60', 1530.84, 19.18, true),
        ('10000000-0000-4000-8000-000000000002', 'Tioga',    'Fastr X',      '20 x 1.75', 1554.77, 19.48, true),
        ('10000000-0000-4000-8000-000000000003', 'Tioga',    'Fastr X',      '20 x 1.85', 1570.73, 19.68, true),
        ('10000000-0000-4000-8000-000000000004', 'Tioga',    'Fastr X',      '24 x 1.75', 1872.08, 23.46, true),
        ('10000000-0000-4000-8000-000000000005', 'Maxxis',   'Torch',        '20 x 1.60', 1530.84, 19.18, true),
        ('10000000-0000-4000-8000-000000000006', 'Maxxis',   'Torch',        '20 x 1.75', 1554.77, 19.48, true),
        ('10000000-0000-4000-8000-000000000007', 'Maxxis',   'Torch',        '20 x 1.85', 1570.73, 19.68, true),
        ('10000000-0000-4000-8000-000000000008', 'Maxxis',   'Torch',        '24 x 1.75', 1872.08, 23.46, true),
        ('10000000-0000-4000-8000-000000000009', 'Vee Tire', 'Speedbooster', '20 x 1.60', 1530.84, 19.18, true),
        ('10000000-0000-4000-8000-000000000010', 'Vee Tire', 'Speedbooster', '20 x 1.75', 1554.77, 19.48, true),
        ('10000000-0000-4000-8000-000000000011', 'Vee Tire', 'Speedbooster', '20 x 1.85', 1570.73, 19.68, true),
        ('10000000-0000-4000-8000-000000000012', 'Vee Tire', 'Speedbooster', '24 x 1.75', 1872.08, 23.46, true)
      ON CONFLICT (id) DO NOTHING;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DELETE FROM equipment.tire_specs WHERE id = ANY($1::uuid[]);',
      [SEED_TIRE_IDS],
    );
  }
}
