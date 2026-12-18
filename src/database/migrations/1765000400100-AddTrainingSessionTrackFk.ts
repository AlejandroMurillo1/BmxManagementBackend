import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTrainingSessionTrackFk1765000400100 implements MigrationInterface {
  name = 'AddTrainingSessionTrackFk1765000400100';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE training.training_sessions
        ADD CONSTRAINT fk_training_sessions_track
        FOREIGN KEY (track_id) REFERENCES timetrials.tracks(id) ON DELETE RESTRICT;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE training.training_sessions
        DROP CONSTRAINT IF EXISTS fk_training_sessions_track;
    `);
  }
}
