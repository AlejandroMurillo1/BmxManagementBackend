import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { Invitation } from '../../../src/modules/iam/domain/entities/invitation.entity';
import { InvitationStatus } from '../../../src/modules/iam/domain/enums/invitation-status.enum';
import { MembershipRole } from '../../../src/modules/iam/domain/enums/membership-role.enum';
import { TypeOrmInvitationRepository } from '../../../src/modules/iam/infrastructure/persistence/repositories/typeorm-invitation.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import { insertOrganization, insertUser } from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmInvitationRepository (Integration)', () => {
  let ds: DataSource;
  let repo: TypeOrmInvitationRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repo = new TypeOrmInvitationRepository(new TransactionalEntityManager(ds));
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-IAMR-10] should save, findById, findByTokenHash, findPending and listByOrganization with optional status filter', async () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const creator = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: creator.id });

    const hashA = 'a'.repeat(64);
    const hashB = 'b'.repeat(64);

    const pendingInv = Invitation.create(
      {
        organizationId: org.id,
        invitedEmail: 'ath@bmx.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: hashA,
        invitedBy: creator.id,
        ttlDays: 7,
      },
      clock,
    );
    const revokedInv = Invitation.create(
      {
        organizationId: org.id,
        invitedEmail: 'coach@bmx.co',
        targetRole: MembershipRole.COACH,
        tokenHash: hashB,
        invitedBy: creator.id,
        ttlDays: 7,
      },
      clock,
    );
    revokedInv.revoke();

    await repo.save(pendingInv);
    await repo.save(revokedInv);

    expect((await repo.findById(pendingInv.id))?.id).toBe(pendingInv.id);
    expect(await repo.findById(randomUUID())).toBeNull();
    expect((await repo.findByTokenHash(hashA))?.id).toBe(pendingInv.id);
    expect(await repo.findByTokenHash('c'.repeat(64))).toBeNull();
    expect(
      (await repo.findPending(org.id, 'ath@bmx.co', MembershipRole.ATHLETE))?.id,
    ).toBe(pendingInv.id);
    expect(
      await repo.findPending(org.id, 'coach@bmx.co', MembershipRole.COACH),
    ).toBeNull();

    expect(await repo.listByOrganization(org.id)).toHaveLength(2);
    const pendingList = await repo.listByOrganization(org.id, InvitationStatus.PENDING);
    expect(pendingList).toHaveLength(1);
    expect(pendingList[0]?.id).toBe(pendingInv.id);
  });
});
