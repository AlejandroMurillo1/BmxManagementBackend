import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { InvitationService } from '../../application/services/invitation.service';
import { InvitationStatus } from '../../domain/enums/invitation-status.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../domain/enums/membership-status.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { ORG_ACCESS_REQUIREMENT_KEY } from '../decorators/org-access.decorators';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { InvitationController } from './invitation.controller';

const sampleInvitationView = {
  id: 'inv-1',
  organizationId: 'org-1',
  invitedEmail: 'rider@bmx.co',
  targetRole: MembershipRole.ATHLETE,
  status: InvitationStatus.PENDING,
  expiresAt: new Date('2026-01-22T12:00:00.000Z'),
  invitedBy: 'coach-1',
  createdAt: new Date('2026-01-15T12:00:00.000Z'),
};

describe('InvitationController', () => {
  let controller: InvitationController;
  let service: jest.Mocked<
    Pick<InvitationService, 'create' | 'list' | 'revoke' | 'accept'>
  >;

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue({
        invitation: sampleInvitationView,
        token: 'plain-token-123',
      }),
      list: jest.fn().mockResolvedValue([sampleInvitationView]),
      revoke: jest.fn().mockResolvedValue({
        ...sampleInvitationView,
        status: InvitationStatus.REVOKED,
      }),
      accept: jest.fn().mockResolvedValue({
        id: 'mem-1',
        userId: 'user-2',
        organizationId: 'org-1',
        role: MembershipRole.ATHLETE,
        status: MembershipStatus.ACTIVE,
        joinedAt: new Date('2026-01-15T12:00:00.000Z'),
        updatedBy: null,
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [InvitationController],
      providers: [{ provide: InvitationService, useValue: service }],
    })
      .overrideGuard(OrgRoleGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(InvitationController);
  });

  it('[IAM-CTL-06] should delegate create, list, revoke and accept mapping to ResponseDtos', async () => {
    const coachUser = { userId: 'coach-1', email: 'c@bmx.co', athleteProfileId: null };
    const orgAccess = {
      organizationId: 'org-1',
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    };

    const created = await controller.create('org-1', coachUser, orgAccess, {
      invitedEmail: 'rider@bmx.co',
      targetRole: MembershipRole.ATHLETE,
    });
    expect(service.create).toHaveBeenCalledWith(
      { userId: 'coach-1', roles: [MembershipRole.COACH] },
      'org-1',
      { invitedEmail: 'rider@bmx.co', targetRole: MembershipRole.ATHLETE },
    );
    expect(created.token).toBe('plain-token-123');

    const listed = await controller.list('org-1', { status: InvitationStatus.PENDING });
    expect(service.list).toHaveBeenCalledWith('org-1', InvitationStatus.PENDING);
    expect(listed).toHaveLength(1);

    const revoked = await controller.revoke('org-1', 'inv-1', coachUser, orgAccess);
    expect(service.revoke).toHaveBeenCalledWith(
      { userId: 'coach-1', roles: [MembershipRole.COACH] },
      'org-1',
      'inv-1',
    );
    expect(revoked.status).toBe(InvitationStatus.REVOKED);

    const accepted = await controller.accept(
      { userId: 'user-2', email: 'rider@bmx.co', athleteProfileId: null },
      { token: 'plain-token-123' },
    );
    expect(service.accept).toHaveBeenCalledWith(
      { userId: 'user-2', email: 'rider@bmx.co' },
      'plain-token-123',
    );
    expect(accepted.id).toBe('mem-1');
  });

  it('[IAM-CTL-08] should declare @OrgRoles([COACH, PRESIDENT]) on create, list and revoke', () => {
    const reflector = new Reflector();

    for (const handler of [
      InvitationController.prototype.create,
      InvitationController.prototype.list,
      InvitationController.prototype.revoke,
    ]) {
      expect(reflector.get(ORG_ACCESS_REQUIREMENT_KEY, handler)).toEqual(
        expect.objectContaining({
          roles: [MembershipRole.COACH, MembershipRole.PRESIDENT],
        }),
      );
    }
  });
});
