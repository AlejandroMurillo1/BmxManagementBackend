import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { OrganizationMembership } from '../../../src/modules/iam/domain/entities/organization-membership.entity';
import { MembershipRole } from '../../../src/modules/iam/domain/enums/membership-role.enum';
import { MembershipStatus } from '../../../src/modules/iam/domain/enums/membership-status.enum';
import { OrganizationType } from '../../../src/modules/iam/domain/enums/organization-type.enum';
import { TypeOrmMembershipRepository } from '../../../src/modules/iam/infrastructure/persistence/repositories/typeorm-membership.repository';
import { TransactionalEntityManager } from '../../../src/shared/infrastructure/typeorm/transactional-entity-manager';
import { TypeOrmUnitOfWork } from '../../../src/shared/infrastructure/typeorm/typeorm-unit-of-work';
import { FixedClock } from '../../../src/shared/testing/fixed-clock';
import {
  insertAthleteProfile,
  insertMembership,
  insertOrganization,
  insertUser,
} from '../../factories/sql.factories';
import { cleanDatabase } from '../../utils/db-cleaner';
import { createTestDataSource } from '../../utils/test-data-source';

describe('TypeOrmMembershipRepository (Integration)', () => {
  let ds: DataSource;
  let tem: TransactionalEntityManager;
  let uow: TypeOrmUnitOfWork;
  let repo: TypeOrmMembershipRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    tem = new TransactionalEntityManager(ds);
    uow = new TypeOrmUnitOfWork(ds, tem);
    repo = new TypeOrmMembershipRepository(tem);
  });

  beforeEach(async () => {
    await cleanDatabase(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
  });

  it('[INT-IAMR-04] should findActiveOrganizationsOfUser grouping roles and excluding REVOKED/LEFT and inactive orgs', async () => {
    const user = await insertUser(ds);
    const activeOrg = await insertOrganization(ds, {
      name: 'Club Activo',
      createdBy: user.id,
      isActive: true,
    });
    const inactiveOrg = await insertOrganization(ds, {
      name: 'Club Inactivo',
      createdBy: user.id,
      isActive: false,
    });
    const revokedOrg = await insertOrganization(ds, {
      name: 'Club Revocado',
      createdBy: user.id,
      isActive: true,
    });

    await insertMembership(ds, {
      userId: user.id,
      organizationId: activeOrg.id,
      role: 'COACH',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: user.id,
      organizationId: activeOrg.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: user.id,
      organizationId: activeOrg.id,
      role: 'PRESIDENT',
      status: 'LEFT',
    });
    await insertMembership(ds, {
      userId: user.id,
      organizationId: inactiveOrg.id,
      role: 'PRESIDENT',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: user.id,
      organizationId: revokedOrg.id,
      role: 'ATHLETE',
      status: 'REVOKED',
    });

    const result = await repo.findActiveOrganizationsOfUser(user.id);
    expect(result).toHaveLength(1);
    expect(result[0]?.organization.id).toBe(activeOrg.id);
    expect(result[0]?.roles.sort()).toEqual([MembershipRole.ATHLETE, MembershipRole.COACH]);
  });

  it('[INT-IAMR-05] should countActiveByRole and support findById, findOne, findActiveByUserAndOrg and saveMany', async () => {
    const clock = new FixedClock('2026-01-15T12:00:00.000Z');
    const u1 = await insertUser(ds);
    const u2 = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: u1.id });

    const m1 = OrganizationMembership.create(
      { userId: u1.id, organizationId: org.id, role: MembershipRole.PRESIDENT },
      clock,
    );
    const m2 = OrganizationMembership.create(
      { userId: u2.id, organizationId: org.id, role: MembershipRole.PRESIDENT },
      clock,
    );
    m2.revoke(u1.id);

    await repo.saveMany([m1, m2]);
    await repo.saveMany([]);

    expect(await repo.countActiveByRole(org.id, MembershipRole.PRESIDENT)).toBe(1);
    expect((await repo.findById(m1.id))?.id).toBe(m1.id);
    expect(await repo.findById(randomUUID())).toBeNull();
    expect((await repo.findOne(u1.id, org.id, MembershipRole.PRESIDENT))?.id).toBe(m1.id);
    expect(await repo.findOne(u1.id, org.id, MembershipRole.COACH)).toBeNull();
    expect(await repo.findActiveByUserAndOrg(u1.id, org.id)).toHaveLength(1);
    expect(await repo.findActiveByUserAndOrg(u2.id, org.id)).toHaveLength(0);
  });

  it('[INT-IAMR-06] should listByOrganization with status/role filters, pagination and joined_at ASC ordering', async () => {
    const creator = await insertUser(ds, { firstName: 'Pres', lastName: 'One' });
    const athUser = await insertUser(ds, { firstName: 'Ath', lastName: 'Two' });
    const athProfile = await insertAthleteProfile(ds, { userId: athUser.id });
    const org = await insertOrganization(ds, { createdBy: creator.id });

    await insertMembership(ds, {
      userId: creator.id,
      organizationId: org.id,
      role: 'PRESIDENT',
      status: 'ACTIVE',
      joinedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    await insertMembership(ds, {
      userId: athUser.id,
      organizationId: org.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
      joinedAt: new Date('2026-01-02T00:00:00.000Z'),
    });

    const allPage = await repo.listByOrganization(org.id, {}, { limit: 1, offset: 0 });
    expect(allPage.total).toBe(2);
    expect(allPage.items).toHaveLength(1);
    expect(allPage.items[0]?.userId).toBe(creator.id);

    const athletesOnly = await repo.listByOrganization(
      org.id,
      { role: MembershipRole.ATHLETE, status: MembershipStatus.ACTIVE },
      { limit: 10, offset: 0 },
    );
    expect(athletesOnly.total).toBe(1);
    expect(athletesOnly.items[0]?.athleteProfileId).toBe(athProfile.id);
  });

  it('[INT-IAMR-07] should resolve isActiveAthleteOf and listActiveAthleteProfileIds excluding inactive users', async () => {
    const activeUser = await insertUser(ds, { isActive: true });
    const inactiveUser = await insertUser(ds, { isActive: false });
    const activeProfile = await insertAthleteProfile(ds, { userId: activeUser.id });
    const inactiveProfile = await insertAthleteProfile(ds, { userId: inactiveUser.id });
    const org = await insertOrganization(ds, { createdBy: activeUser.id });

    await insertMembership(ds, {
      userId: activeUser.id,
      organizationId: org.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: inactiveUser.id,
      organizationId: org.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });

    expect(await repo.isActiveAthleteOf(activeProfile.id, org.id)).toBe(true);
    expect(await repo.isActiveAthleteOf(inactiveProfile.id, org.id)).toBe(false);
    expect(await repo.listActiveAthleteProfileIds(org.id)).toEqual([activeProfile.id]);
  });

  it('[INT-IAMR-08] [INT-IAMR-09] should resolve findSharedStaffOrganizations across CLUB and SELECTION and return [] when staff is REVOKED', async () => {
    const athleteUser = await insertUser(ds);
    const athleteProfile = await insertAthleteProfile(ds, { userId: athleteUser.id });
    const clubCoach = await insertUser(ds);
    const selCoach = await insertUser(ds);
    const otherClubCoach = await insertUser(ds);
    const revokedCoach = await insertUser(ds);

    const clubC = await insertOrganization(ds, {
      type: 'CLUB',
      createdBy: clubCoach.id,
    });
    const selectionS = await insertOrganization(ds, {
      type: 'SELECTION',
      createdBy: selCoach.id,
    });
    const otherClub = await insertOrganization(ds, {
      type: 'CLUB',
      createdBy: otherClubCoach.id,
    });

    await insertMembership(ds, {
      userId: athleteUser.id,
      organizationId: clubC.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: athleteUser.id,
      organizationId: selectionS.id,
      role: 'ATHLETE',
      status: 'ACTIVE',
    });

    await insertMembership(ds, {
      userId: clubCoach.id,
      organizationId: clubC.id,
      role: 'COACH',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: selCoach.id,
      organizationId: selectionS.id,
      role: 'COACH',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: otherClubCoach.id,
      organizationId: otherClub.id,
      role: 'COACH',
      status: 'ACTIVE',
    });
    await insertMembership(ds, {
      userId: revokedCoach.id,
      organizationId: clubC.id,
      role: 'COACH',
      status: 'REVOKED',
    });

    expect(await repo.findSharedStaffOrganizations(clubCoach.id, athleteProfile.id)).toEqual([
      { organizationId: clubC.id, organizationType: OrganizationType.CLUB },
    ]);
    expect(await repo.findSharedStaffOrganizations(selCoach.id, athleteProfile.id)).toEqual([
      { organizationId: selectionS.id, organizationType: OrganizationType.SELECTION },
    ]);
    expect(
      await repo.findSharedStaffOrganizations(otherClubCoach.id, athleteProfile.id),
    ).toEqual([]);
    expect(
      await repo.findSharedStaffOrganizations(revokedCoach.id, athleteProfile.id),
    ).toEqual([]);
  });

  it('[INT-IAMR-11] should rollback MembershipRepository.save inside failed UnitOfWork', async () => {
    const clock = new FixedClock();
    const user = await insertUser(ds);
    const org = await insertOrganization(ds, { createdBy: user.id });
    const m = OrganizationMembership.create(
      { userId: user.id, organizationId: org.id, role: MembershipRole.ATHLETE },
      clock,
    );

    await expect(
      uow.run(async () => {
        await repo.save(m);
        throw new Error('rollback membership');
      }),
    ).rejects.toThrow('rollback membership');

    expect(await repo.findById(m.id)).toBeNull();
  });
});
