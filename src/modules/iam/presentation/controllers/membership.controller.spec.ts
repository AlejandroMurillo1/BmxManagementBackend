import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { MembershipService } from '../../application/services/membership.service';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../domain/enums/membership-status.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { ORG_ACCESS_REQUIREMENT_KEY } from '../decorators/org-access.decorators';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { MembershipController } from './membership.controller';

describe('MembershipController', () => {
  let controller: MembershipController;
  let service: jest.Mocked<Pick<MembershipService, 'revoke' | 'leave'>>;

  beforeEach(async () => {
    service = {
      revoke: jest.fn().mockResolvedValue({
        id: 'mem-1',
        userId: 'user-2',
        organizationId: 'org-1',
        role: MembershipRole.ATHLETE,
        status: MembershipStatus.REVOKED,
        joinedAt: new Date('2026-01-15T12:00:00.000Z'),
        updatedBy: 'coach-1',
      }),
      leave: jest.fn().mockResolvedValue(undefined),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [MembershipController],
      providers: [{ provide: MembershipService, useValue: service }],
    })
      .overrideGuard(OrgRoleGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(MembershipController);
  });

  it('[IAM-CTL-06] should delegate revoke and leave properly', async () => {
    const coachUser = { userId: 'coach-1', email: 'c@bmx.co', athleteProfileId: null };
    const orgAccess = {
      organizationId: 'org-1',
      organizationType: OrganizationType.CLUB,
      roles: [MembershipRole.COACH],
    };

    const revoked = await controller.revoke('org-1', 'mem-1', coachUser, orgAccess);
    expect(service.revoke).toHaveBeenCalledWith(
      { userId: 'coach-1', roles: [MembershipRole.COACH] },
      'org-1',
      'mem-1',
    );
    expect(revoked.status).toBe(MembershipStatus.REVOKED);

    await controller.leave('org-1', coachUser);
    expect(service.leave).toHaveBeenCalledWith('coach-1', 'org-1');
  });

  it('[IAM-CTL-08] should attach exact @OrgRoles metadata to revoke and leave', () => {
    const reflector = new Reflector();

    expect(
      reflector.get(ORG_ACCESS_REQUIREMENT_KEY, MembershipController.prototype.revoke),
    ).toEqual(
      expect.objectContaining({
        roles: [MembershipRole.COACH, MembershipRole.PRESIDENT],
      }),
    );

    expect(
      reflector.get(ORG_ACCESS_REQUIREMENT_KEY, MembershipController.prototype.leave),
    ).toEqual(
      expect.objectContaining({
        roles: [MembershipRole.ATHLETE, MembershipRole.COACH, MembershipRole.PRESIDENT],
      }),
    );
  });
});
