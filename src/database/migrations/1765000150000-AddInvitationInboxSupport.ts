import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvitationInboxSupport1765000150000 implements MigrationInterface {
  name = 'AddInvitationInboxSupport1765000150000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE iam.invitations
        DROP CONSTRAINT ck_invitations_status,
        ADD CONSTRAINT ck_invitations_status
          CHECK (status IN ('PENDING','ACCEPTED','REVOKED','EXPIRED','DECLINED'));
    `);

    await queryRunner.query(`
      CREATE INDEX ix_invitations_email_status
        ON iam.invitations (invited_email, status);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX iam.ix_invitations_email_status;');
    await queryRunner.query(`
      UPDATE iam.invitations SET status = 'REVOKED' WHERE status = 'DECLINED';
    `);
    await queryRunner.query(`
      ALTER TABLE iam.invitations
        DROP CONSTRAINT ck_invitations_status,
        ADD CONSTRAINT ck_invitations_status
          CHECK (status IN ('PENDING','ACCEPTED','REVOKED','EXPIRED'));
    `);
  }
}
