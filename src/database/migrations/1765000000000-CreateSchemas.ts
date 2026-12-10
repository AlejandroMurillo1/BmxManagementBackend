import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSchemas1765000000000 implements MigrationInterface {
  name = 'CreateSchemas1765000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE SCHEMA IF NOT EXISTS iam;');
    await queryRunner.query('CREATE SCHEMA IF NOT EXISTS equipment;');
    await queryRunner.query('CREATE SCHEMA IF NOT EXISTS training;');
    await queryRunner.query('CREATE SCHEMA IF NOT EXISTS timetrials;');
    await queryRunner.query('CREATE SCHEMA IF NOT EXISTS physical;');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP SCHEMA IF EXISTS physical RESTRICT;');
    await queryRunner.query('DROP SCHEMA IF EXISTS timetrials RESTRICT;');
    await queryRunner.query('DROP SCHEMA IF EXISTS training RESTRICT;');
    await queryRunner.query('DROP SCHEMA IF EXISTS equipment RESTRICT;');
    await queryRunner.query('DROP SCHEMA IF EXISTS iam RESTRICT;');
  }
}
