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

  it('[INT-IAMR-11] should list invitations by invited email joined with active organization metadata and persist DECLINED status', async () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const creator = await insertUser(ds);
    const club = await insertOrganization(ds, {
      createdBy: creator.id,
      name: 'Club BMX Envigado',
      type: 'CLUB',
      city: 'Envigado',
    });
    const selection = await insertOrganization(ds, {
      createdBy: creator.id,
      name: 'Selección Antioquia',
      type: 'SELECTION',
      city: 'Medellín',
    });

    const invClub = Invitation.create(
      {
        organizationId: club.id,
        invitedEmail: 'rider@bmx.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: '1'.repeat(64),
        invitedBy: creator.id,
        ttlDays: 7,
      },
      clock,
    );
    const invSel = Invitation.create(
      {
        organizationId: selection.id,
        invitedEmail: 'rider@bmx.co',
        targetRole: MembershipRole.ATHLETE,
        tokenHash: '2'.repeat(64),
        invitedBy: creator.id,
        ttlDays: 7,
      },
      clock,
    );
    invSel.decline('rider@bmx.co', clock.now());

    await repo.save(invClub);
    await repo.save(invSel);

    const allMine = await repo.listByInvitedEmail('  Rider@BMX.co ');
    expect(allMine).toHaveLength(2);
    const clubRow = allMine.find((r) => r.invitation.id === invClub.id);
    const selRow = allMine.find((r) => r.invitation.id === invSel.id);
    expect(clubRow?.organizationName).toBe('Club BMX Envigado');
    expect(clubRow?.organizationType).toBe('CLUB');
    expect(clubRow?.organizationCity).toBe('Envigado');
    expect(selRow?.invitation.status).toBe(InvitationStatus.DECLINED);
  });
});
