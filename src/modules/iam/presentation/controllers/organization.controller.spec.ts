import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { OrganizationService } from '../../application/services/organization.service';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../domain/enums/membership-status.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { ORG_ACCESS_REQUIREMENT_KEY } from '../decorators/org-access.decorators';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { OrganizationController } from './organization.controller';

const orgView = {
  id: 'org-1',
  name: 'Club BMX Antioquia',
  type: OrganizationType.CLUB,
  city: 'Medellín',
  isActive: true,
  createdBy: 'user-1',
  createdAt: new Date('2026-01-15T12:00:00.000Z'),
};

describe('OrganizationController', () => {
  let controller: OrganizationController;
  let service: jest.Mocked<
    Pick<OrganizationService, 'create' | 'listMine' | 'getById' | 'listMembers'>
  >;

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue(orgView),
      listMine: jest
        .fn()
        .mockResolvedValue([{ organization: orgView, roles: [MembershipRole.PRESIDENT] }]),
      getById: jest.fn().mockResolvedValue(orgView),
      listMembers: jest.fn().mockResolvedValue({
        items: [
          {
            membershipId: 'm1',
            userId: 'user-1',
            email: 'a@b.co',
            firstName: 'A',
            lastName: 'B',
            athleteProfileId: null,
            role: MembershipRole.PRESIDENT,
            status: MembershipStatus.ACTIVE,
            joinedAt: new Date('2026-01-15T12:00:00.000Z'),
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [OrganizationController],
      providers: [{ provide: OrganizationService, useValue: service }],
    })
      .overrideGuard(OrgRoleGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(OrganizationController);
  });

  it('[IAM-CTL-06] should delegate create, listMine, getById and listMembers mapping to ResponseDtos', async () => {
    const actor = { userId: 'user-1', email: 'a@b.co', athleteProfileId: null };

    const created = await controller.create(actor, {
      name: 'Club BMX Antioquia',
      type: OrganizationType.CLUB,
      city: 'Medellín',
    });
    expect(service.create).toHaveBeenCalledWith('user-1', expect.any(Object));
    expect(created.id).toBe('org-1');

    const mine = await controller.listMine(actor);
    expect(mine).toHaveLength(1);
    expect(mine[0]?.roles).toEqual([MembershipRole.PRESIDENT]);

    const fetched = await controller.getById('org-1');
    expect(service.getById).toHaveBeenCalledWith('org-1');
    expect(fetched.name).toBe('Club BMX Antioquia');

    const members = await controller.listMembers('org-1', {
      limit: 20,
      offset: 0,
      status: MembershipStatus.ACTIVE,
    });
    expect(service.listMembers).toHaveBeenCalledWith(
      'org-1',
      { status: MembershipStatus.ACTIVE, role: undefined },
      { limit: 20, offset: 0 },
    );
    expect(members.total).toBe(1);
    expect(members.items[0]?.membershipId).toBe('m1');
  });

  it('[IAM-CTL-08] should declare exact @OrgRoles metadata on getById and listMembers', () => {
    const reflector = new Reflector();

    expect(
      reflector.get(ORG_ACCESS_REQUIREMENT_KEY, OrganizationController.prototype.getById),
    ).toEqual(
      expect.objectContaining({
        roles: [MembershipRole.ATHLETE, MembershipRole.COACH, MembershipRole.PRESIDENT],
      }),
    );

    expect(
      reflector.get(
        ORG_ACCESS_REQUIREMENT_KEY,
        OrganizationController.prototype.listMembers,
      ),
    ).toEqual(
      expect.objectContaining({
        roles: [MembershipRole.COACH, MembershipRole.PRESIDENT],
      }),
    );
  });
});
