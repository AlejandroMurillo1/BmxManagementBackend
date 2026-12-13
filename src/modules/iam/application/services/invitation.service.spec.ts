import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { AppConfigService } from '../../../../config/app-config.service';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { InvitationStatus } from '../../domain/enums/invitation-status.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../domain/enums/membership-status.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { IAM_EVENTS } from '../../domain/events/invitation-created.event';
import type { AthleteProfileRepository } from '../../domain/repositories/athlete-profile.repository.interface';
import type { InvitationRepository } from '../../domain/repositories/invitation.repository.interface';
import type { MembershipRepository } from '../../domain/repositories/membership.repository.interface';
import type { OrganizationRepository } from '../../domain/repositories/organization.repository.interface';
import type { UserRepository } from '../../domain/repositories/user.repository.interface';
import { RolePolicyService } from '../../domain/services/role-policy.service';
import {
  aMembership,
  anAthleteProfile,
  anInvitation,
  anOrganization,
  aUser,
} from '../../testing/iam.fixtures';
import type { InvitationTokenService } from '../ports/invitation-token.port';
import { InvitationService } from './invitation.service';

function setup() {
  const clock = new FixedClock('2026-01-15T12:00:00.000Z');
  const uowFinishSpy = jest.fn();
  const uow: UnitOfWork = {
    async run<T>(work: () => Promise<T>): Promise<T> {
      const res = await work();
      uowFinishSpy();
      return res;
    },
  };

  const invitationRepo: jest.Mocked<InvitationRepository> = {
    findById: jest.fn(),
    findByTokenHash: jest.fn(),
    findPending: jest.fn(),
    listByOrganization: jest.fn(),
    listByInvitedEmail: jest.fn(),
    save: jest.fn(),
  };

  const orgRepo: jest.Mocked<OrganizationRepository> = {
    findById: jest.fn(),
    save: jest.fn(),
  };

  const membershipRepo: jest.Mocked<MembershipRepository> = {
    findById: jest.fn(),
    findOne: jest.fn(),
    findActiveByUserAndOrg: jest.fn(),
    findActiveOrganizationsOfUser: jest.fn().mockResolvedValue([]),
    countActiveByRole: jest.fn(),
    listByOrganization: jest.fn(),
    isActiveAthleteOf: jest.fn(),
    listActiveAthleteProfileIds: jest.fn(),
    findSharedStaffOrganizations: jest.fn(),
    save: jest.fn(),
    saveMany: jest.fn(),
  };

  const userRepo: jest.Mocked<UserRepository> = {
    findById: jest.fn(),
    findByEmail: jest.fn(),
    existsByEmail: jest.fn(),
    findAuthContext: jest.fn(),
    save: jest.fn(),
  };

  const athleteProfileRepo: jest.Mocked<AthleteProfileRepository> = {
    findById: jest.fn(),
    findByUserId: jest.fn(),
    findByIds: jest.fn(),
    save: jest.fn(),
  };

  const tokenService: jest.Mocked<InvitationTokenService> = {
    generate: jest.fn().mockReturnValue({ plain: 'plain-token-43chars', hash: 'a'.repeat(64) }),
    hash: jest.fn().mockReturnValue('a'.repeat(64)),
  };

  const eventEmitter = {
    emitAsync: jest.fn().mockResolvedValue([]),
  } as unknown as jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

  const config = {
    invitationTtlDays: 7,
  } as unknown as AppConfigService;

  const service = new InvitationService(
    invitationRepo,
    orgRepo,
    membershipRepo,
    userRepo,
    athleteProfileRepo,
    new RolePolicyService(),
    tokenService,
    eventEmitter as unknown as EventEmitter2,
    config,
    uow,
    clock,
  );

  return {
    service,
    invitationRepo,
    orgRepo,
    membershipRepo,
    userRepo,
    athleteProfileRepo,
    tokenService,
    eventEmitter,
    uowFinishSpy,
    clock,
  };
}

describe('InvitationService', () => {
  const presidentActor = {
    userId: '00000000-0000-4000-8000-000000000001',
    roles: [MembershipRole.PRESIDENT],
  };
  const coachActor = {
    userId: '00000000-0000-4000-8000-000000000002',
    roles: [MembershipRole.COACH],
  };

  it('[IAM-INVS-01] should allow PRESIDENT to invite COACH, store token hash, return plain token once and emit event AFTER commit', async () => {
    const { service, orgRepo, invitationRepo, userRepo, eventEmitter, uowFinishSpy } = setup();
    const org = anOrganization();
    orgRepo.findById.mockResolvedValue(org);
    invitationRepo.findPending.mockResolvedValue(null);
    userRepo.findByEmail.mockResolvedValue(null);

    const created = await service.create(presidentActor, org.id, {
      invitedEmail: 'Coach@BMX.co',
      targetRole: MembershipRole.COACH,
    });

    expect(created.token).toBe('plain-token-43chars');
    expect(invitationRepo.save.mock.calls[0]?.[0]?.token).toBe('a'.repeat(64));
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
      IAM_EVENTS.INVITATION_CREATED,
      expect.objectContaining({
        invitationId: created.invitation.id,
        organizationId: org.id,
        invitedEmail: 'coach@bmx.co',
        targetRole: MembershipRole.COACH,
        invitedBy: presidentActor.userId,
      }),
    );
    const commitOrder = uowFinishSpy.mock.invocationCallOrder[0] ?? 0;
    const emitOrder = eventEmitter.emitAsync.mock.invocationCallOrder[0] ?? 0;
    expect(emitOrder).toBeGreaterThan(commitOrder);
  });

  it('[IAM-INVS-02] should allow COACH to invite ATHLETE', async () => {
    const { service, orgRepo, invitationRepo, userRepo } = setup();
    const org = anOrganization();
    orgRepo.findById.mockResolvedValue(org);
    invitationRepo.findPending.mockResolvedValue(null);
    userRepo.findByEmail.mockResolvedValue(null);

    const res = await service.create(coachActor, org.id, {
      invitedEmail: 'ath@bmx.co',
      targetRole: MembershipRole.ATHLETE,
    });
    expect(res.invitation.targetRole).toBe(MembershipRole.ATHLETE);
  });

  it('[IAM-INVS-03] should deny COACH from inviting COACH or PRESIDENT with INVITATION_ROLE_NOT_ALLOWED', async () => {
    const { service } = setup();

    await expect(
      service.create(coachActor, 'org-1', {
        invitedEmail: 'c@bmx.co',
        targetRole: MembershipRole.COACH,
      }),
    ).rejects.toMatchObject({ code: 'INVITATION_ROLE_NOT_ALLOWED' });

    await expect(
      service.create(coachActor, 'org-1', {
        invitedEmail: 'p@bmx.co',
        targetRole: MembershipRole.PRESIDENT,
      }),
    ).rejects.toMatchObject({ code: 'INVITATION_ROLE_NOT_ALLOWED' });
  });

  it('[IAM-INVS-04] should reject creating duplicate PENDING invitation with INVITATION_ALREADY_PENDING', async () => {
    const { service, orgRepo, invitationRepo } = setup();
    const org = anOrganization();
    orgRepo.findById.mockResolvedValue(org);
    invitationRepo.findPending.mockResolvedValue(anInvitation());

    await expect(
      service.create(presidentActor, org.id, {
        invitedEmail: 'invitee@bmx.co',
        targetRole: MembershipRole.ATHLETE,
      }),
    ).rejects.toMatchObject({ code: 'INVITATION_ALREADY_PENDING' });
  });

  it('[IAM-INVS-05] should reject invitation when target email is already an ACTIVE member with that role', async () => {
    const { service, orgRepo, invitationRepo, userRepo, membershipRepo } = setup();
    const org = anOrganization();
    const existingUser = aUser({ email: 'member@bmx.co' });
    orgRepo.findById.mockResolvedValue(org);
    invitationRepo.findPending.mockResolvedValue(null);
    userRepo.findByEmail.mockResolvedValue(existingUser);
    membershipRepo.findOne.mockResolvedValue(
      aMembership({
        userId: existingUser.id,
        organizationId: org.id,
        role: MembershipRole.ATHLETE,
        status: MembershipStatus.ACTIVE,
      }),
    );

    await expect(
      service.create(presidentActor, org.id, {
        invitedEmail: 'member@bmx.co',
        targetRole: MembershipRole.ATHLETE,
      }),
    ).rejects.toMatchObject({ code: 'ALREADY_MEMBER' });
  });

  it('[IAM-INVS-06] should reject invitation on missing or inactive organization', async () => {
    const { service, orgRepo } = setup();

    orgRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.create(presidentActor, 'missing', {
        invitedEmail: 'a@bmx.co',
        targetRole: MembershipRole.ATHLETE,
      }),
    ).rejects.toMatchObject({ code: 'ORGANIZATION_NOT_FOUND' });

    orgRepo.findById.mockResolvedValueOnce(anOrganization({ isActive: false }));
    await expect(
      service.create(presidentActor, 'org-inactive', {
        invitedEmail: 'a@bmx.co',
        targetRole: MembershipRole.ATHLETE,
      }),
    ).rejects.toMatchObject({ code: 'ORGANIZATION_INACTIVE' });
  });

  it('[IAM-INVS-07] should accept valid invitation, create ACTIVE membership and save accepted invitation in same transaction', async () => {
    const { service, invitationRepo, orgRepo, membershipRepo, athleteProfileRepo } = setup();
    const org = anOrganization();
    const inv = anInvitation({
      organizationId: org.id,
      invitedEmail: 'rider@bmx.co',
      targetRole: MembershipRole.ATHLETE,
    });
    invitationRepo.findByTokenHash.mockResolvedValue(inv);
    orgRepo.findById.mockResolvedValue(org);
    membershipRepo.findOne.mockResolvedValue(null);
    athleteProfileRepo.findByUserId.mockResolvedValue(anAthleteProfile());

    const view = await service.accept(
      { userId: 'user-1', email: 'rider@bmx.co' },
      'plain-token',
    );

    expect(view.status).toBe(MembershipStatus.ACTIVE);
    expect(view.role).toBe(MembershipRole.ATHLETE);
    expect(membershipRepo.save).toHaveBeenCalledTimes(1);
    expect(invitationRepo.save).toHaveBeenCalledTimes(1);
    expect(inv.status).toBe(InvitationStatus.ACCEPTED);
  });

  it('[IAM-INVS-08] should reactivate existing REVOKED/LEFT membership of the same role without creating a duplicate row', async () => {
    const { service, invitationRepo, orgRepo, membershipRepo, athleteProfileRepo } = setup();
    const org = anOrganization();
    const inv = anInvitation({
      organizationId: org.id,
      invitedEmail: 'rider@bmx.co',
      targetRole: MembershipRole.ATHLETE,
    });
    const priorLeft = aMembership({
      id: 'existing-membership-id',
      userId: 'user-1',
      organizationId: org.id,
      role: MembershipRole.ATHLETE,
      status: MembershipStatus.LEFT,
    });
    invitationRepo.findByTokenHash.mockResolvedValue(inv);
    orgRepo.findById.mockResolvedValue(org);
    membershipRepo.findOne.mockResolvedValue(priorLeft);
    athleteProfileRepo.findByUserId.mockResolvedValue(anAthleteProfile());

    const view = await service.accept(
      { userId: 'user-1', email: 'rider@bmx.co' },
      'plain-token',
    );

    expect(view.id).toBe('existing-membership-id');
    expect(view.status).toBe(MembershipStatus.ACTIVE);
  });

  it('[IAM-INVS-09] should automatically create empty AthleteProfile when accepting ATHLETE invitation without existing profile (D9)', async () => {
    const { service, invitationRepo, orgRepo, membershipRepo, athleteProfileRepo } = setup();
    const org = anOrganization();
    const inv = anInvitation({
      organizationId: org.id,
      invitedEmail: 'newrider@bmx.co',
      targetRole: MembershipRole.ATHLETE,
    });
    invitationRepo.findByTokenHash.mockResolvedValue(inv);
    orgRepo.findById.mockResolvedValue(org);
    membershipRepo.findOne.mockResolvedValue(null);
    athleteProfileRepo.findByUserId.mockResolvedValue(null);

    await service.accept({ userId: 'user-new', email: 'newrider@bmx.co' }, 'plain-token');

    expect(athleteProfileRepo.save).toHaveBeenCalledTimes(1);
    expect(athleteProfileRepo.save.mock.calls[0]?.[0]?.userId).toBe('user-new');
  });

  it('[IAM-INVS-10] should throw INVITATION_NOT_FOUND on unknown token', async () => {
    const { service, invitationRepo } = setup();
    invitationRepo.findByTokenHash.mockResolvedValue(null);

    await expect(
      service.accept({ userId: 'u1', email: 'a@b.co' }, 'unknown'),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_FOUND' });
  });

  it('[IAM-INVS-11] should persist EXPIRED status outside rolled-back transaction and throw INVITATION_EXPIRED', async () => {
    const { service, invitationRepo } = setup();
    const expiredInv = anInvitation({
      invitedEmail: 'rider@bmx.co',
      expiresAt: new Date('2026-01-10T00:00:00.000Z'),
    });
    invitationRepo.findByTokenHash.mockResolvedValue(expiredInv);

    await expect(
      service.accept({ userId: 'u1', email: 'rider@bmx.co' }, 'expired-tok'),
    ).rejects.toMatchObject({ code: 'INVITATION_EXPIRED' });

    expect(expiredInv.status).toBe(InvitationStatus.EXPIRED);
    expect(invitationRepo.save).toHaveBeenCalledWith(expiredInv);
  });

  it('[IAM-INVS-12] should throw INVITATION_EMAIL_MISMATCH when accepting user email differs', async () => {
    const { service, invitationRepo } = setup();
    invitationRepo.findByTokenHash.mockResolvedValue(
      anInvitation({ invitedEmail: 'intended@bmx.co' }),
    );

    await expect(
      service.accept({ userId: 'u1', email: 'other@bmx.co' }, 'tok'),
    ).rejects.toMatchObject({ code: 'INVITATION_EMAIL_MISMATCH' });
  });

  it('[IAM-INVS-13] should throw INVITATION_NOT_PENDING when invitation was already ACCEPTED or REVOKED', async () => {
    const { service, invitationRepo } = setup();
    invitationRepo.findByTokenHash.mockResolvedValue(
      anInvitation({ status: InvitationStatus.REVOKED }),
    );

    await expect(
      service.accept({ userId: 'u1', email: 'invitee@bmx.co' }, 'tok'),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_PENDING' });
  });

  it('[IAM-INVS-14] should throw ALREADY_MEMBER when accepting user already holds ACTIVE membership for that role', async () => {
    const { service, invitationRepo, orgRepo, membershipRepo } = setup();
    const org = anOrganization();
    invitationRepo.findByTokenHash.mockResolvedValue(
      anInvitation({ organizationId: org.id, invitedEmail: 'rider@bmx.co' }),
    );
    orgRepo.findById.mockResolvedValue(org);
    membershipRepo.findOne.mockResolvedValue(
      aMembership({ organizationId: org.id, status: MembershipStatus.ACTIVE }),
    );

    await expect(
      service.accept({ userId: 'u1', email: 'rider@bmx.co' }, 'tok'),
    ).rejects.toMatchObject({ code: 'ALREADY_MEMBER' });
  });

  it('[IAM-INVS-15] should allow PRESIDENT to revoke COACH invitation and deny COACH with INVITATION_ROLE_NOT_ALLOWED', async () => {
    const { service, invitationRepo } = setup();
    const coachInv = anInvitation({ targetRole: MembershipRole.COACH });
    invitationRepo.findById.mockResolvedValue(coachInv);

    await expect(
      service.revoke(coachActor, coachInv.organizationId, coachInv.id),
    ).rejects.toMatchObject({ code: 'INVITATION_ROLE_NOT_ALLOWED' });

    const view = await service.revoke(
      presidentActor,
      coachInv.organizationId,
      coachInv.id,
    );
    expect(view.status).toBe(InvitationStatus.REVOKED);
    expect(invitationRepo.save).toHaveBeenCalledTimes(1);
  });

  it('[IAM-INVS-16] should throw INVITATION_NOT_FOUND when revoking invitation from another org or missing, and list invitations', async () => {
    const { service, invitationRepo } = setup();
    invitationRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.revoke(presidentActor, 'org-1', 'inv-missing'),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_FOUND' });

    invitationRepo.findById.mockResolvedValueOnce(
      anInvitation({ organizationId: 'other-org' }),
    );
    await expect(
      service.revoke(presidentActor, 'org-1', 'inv-1'),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_FOUND' });

    invitationRepo.listByOrganization.mockResolvedValue([anInvitation()]);
    const list = await service.list('org-1', InvitationStatus.PENDING);
    expect(list).toHaveLength(1);
  });

  it('[IAM-INVS-17] should enforce max 1 active CLUB for ATHLETE while allowing SELECTION + CLUB and allowing COACH across clubs', async () => {
    const { service, invitationRepo, orgRepo, membershipRepo, athleteProfileRepo } = setup();
    const clubA = anOrganization({ id: 'club-a', type: OrganizationType.CLUB });
    const clubB = anOrganization({ id: 'club-b', type: OrganizationType.CLUB });
    const selection = anOrganization({ id: 'sel-ant', type: OrganizationType.SELECTION });

    membershipRepo.findActiveOrganizationsOfUser.mockResolvedValue([
      { organization: clubA, roles: [MembershipRole.ATHLETE] },
    ]);
    membershipRepo.findOne.mockResolvedValue(null);
    athleteProfileRepo.findByUserId.mockResolvedValue(anAthleteProfile());

    // 1) Athlete already in Club A cannot join Club B as ATHLETE
    invitationRepo.findByTokenHash.mockResolvedValueOnce(
      anInvitation({
        organizationId: clubB.id,
        invitedEmail: 'rider@bmx.co',
        targetRole: MembershipRole.ATHLETE,
      }),
    );
    orgRepo.findById.mockResolvedValueOnce(clubB);

    await expect(
      service.accept({ userId: 'u1', email: 'rider@bmx.co' }, 'tok-club-b'),
    ).rejects.toMatchObject({ code: 'ATHLETE_ALREADY_IN_CLUB' });

    // 2) Same athlete in Club A CAN join Selection as ATHLETE
    invitationRepo.findByTokenHash.mockResolvedValueOnce(
      anInvitation({
        organizationId: selection.id,
        invitedEmail: 'rider@bmx.co',
        targetRole: MembershipRole.ATHLETE,
      }),
    );
    orgRepo.findById.mockResolvedValueOnce(selection);

    const selMembership = await service.accept(
      { userId: 'u1', email: 'rider@bmx.co' },
      'tok-sel',
    );
    expect(selMembership.organizationId).toBe(selection.id);

    // 3) Coach in Club A CAN join Club B as COACH (rule is not strict for coaches initially)
    membershipRepo.findActiveOrganizationsOfUser.mockResolvedValueOnce([
      { organization: clubA, roles: [MembershipRole.COACH] },
    ]);
    invitationRepo.findByTokenHash.mockResolvedValueOnce(
      anInvitation({
        organizationId: clubB.id,
        invitedEmail: 'coach@bmx.co',
        targetRole: MembershipRole.COACH,
      }),
    );
    orgRepo.findById.mockResolvedValueOnce(clubB);

    const coachMembership = await service.accept(
      { userId: 'coach-1', email: 'coach@bmx.co' },
      'tok-coach-b',
    );
    expect(coachMembership.role).toBe(MembershipRole.COACH);
  });

  it('[IAM-INVS-18] should list user inbox invitations via listMine with organization details and effective EXPIRED filtering', async () => {
    const { service, invitationRepo } = setup();
    const validPending = anInvitation({
      id: 'inv-valid',
      invitedEmail: 'rider@bmx.co',
      status: InvitationStatus.PENDING,
      expiresAt: new Date('2026-01-22T12:00:00.000Z'),
    });
    const stalePending = anInvitation({
      id: 'inv-stale',
      invitedEmail: 'rider@bmx.co',
      status: InvitationStatus.PENDING,
      expiresAt: new Date('2026-01-10T12:00:00.000Z'),
    });

    invitationRepo.listByInvitedEmail.mockResolvedValue([
      {
        invitation: validPending,
        organizationName: 'Club BMX Envigado',
        organizationType: OrganizationType.CLUB,
        organizationCity: 'Envigado',
      },
      {
        invitation: stalePending,
        organizationName: 'Selección Antioquia',
        organizationType: OrganizationType.SELECTION,
        organizationCity: 'Medellín',
      },
    ]);

    const allMine = await service.listMine('  Rider@BMX.co ');
    expect(allMine).toHaveLength(2);
    expect(allMine[0]?.status).toBe(InvitationStatus.PENDING);
    expect(allMine[0]?.organizationName).toBe('Club BMX Envigado');
    expect(allMine[1]?.status).toBe(InvitationStatus.EXPIRED);

    const onlyPending = await service.listMine('rider@bmx.co', InvitationStatus.PENDING);
    expect(onlyPending).toHaveLength(1);
    expect(onlyPending[0]?.id).toBe('inv-valid');
  });

  it('[IAM-INVS-19] should accept invitation directly by ID (acceptById) and reject missing/inactive org', async () => {
    const { service, invitationRepo, orgRepo, membershipRepo, athleteProfileRepo } = setup();
    const org = anOrganization({ id: 'org-1', type: OrganizationType.CLUB });
    const inv = anInvitation({
      id: 'inv-by-id',
      organizationId: org.id,
      invitedEmail: 'rider@bmx.co',
      targetRole: MembershipRole.ATHLETE,
    });

    invitationRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.acceptById({ userId: 'u1', email: 'rider@bmx.co' }, 'missing-id'),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_FOUND' });

    invitationRepo.findById.mockResolvedValueOnce(inv);
    orgRepo.findById.mockResolvedValueOnce(org);
    membershipRepo.findOne.mockResolvedValueOnce(null);
    athleteProfileRepo.findByUserId.mockResolvedValueOnce(anAthleteProfile());

    const view = await service.acceptById(
      { userId: 'u1', email: 'rider@bmx.co' },
      'inv-by-id',
    );
    expect(view.status).toBe(MembershipStatus.ACTIVE);
    expect(inv.status).toBe(InvitationStatus.ACCEPTED);
  });

  it('[IAM-INVS-20] should decline pending invitation by ID (declineById), persist EXPIRED if expired, and reject missing', async () => {
    const { service, invitationRepo } = setup();

    invitationRepo.findById.mockResolvedValueOnce(null);
    await expect(
      service.declineById({ userId: 'u1', email: 'rider@bmx.co' }, 'missing'),
    ).rejects.toMatchObject({ code: 'INVITATION_NOT_FOUND' });

    const expiredInv = anInvitation({
      id: 'inv-exp',
      invitedEmail: 'rider@bmx.co',
      expiresAt: new Date('2026-01-10T00:00:00.000Z'),
    });
    invitationRepo.findById.mockResolvedValueOnce(expiredInv);
    await expect(
      service.declineById({ userId: 'u1', email: 'rider@bmx.co' }, 'inv-exp'),
    ).rejects.toMatchObject({ code: 'INVITATION_EXPIRED' });
    expect(invitationRepo.save).toHaveBeenCalledWith(expiredInv);

    const validInv = anInvitation({
      id: 'inv-ok',
      invitedEmail: 'rider@bmx.co',
    });
    invitationRepo.findById.mockResolvedValueOnce(validInv);
    const declined = await service.declineById(
      { userId: 'u1', email: 'rider@bmx.co' },
      'inv-ok',
    );
    expect(declined.status).toBe(InvitationStatus.DECLINED);
    expect(invitationRepo.save).toHaveBeenCalledWith(validInv);
  });
});
