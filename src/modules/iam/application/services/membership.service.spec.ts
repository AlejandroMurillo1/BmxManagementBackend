import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { FixedClock } from '../../../../shared/testing/fixed-clock';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { MembershipStatus } from '../../domain/enums/membership-status.enum';
import { IAM_EVENTS } from '../../domain/events/invitation-created.event';
import type { MembershipRepository } from '../../domain/repositories/membership.repository.interface';
import { RolePolicyService } from '../../domain/services/role-policy.service';
import { aMembership } from '../../testing/iam.fixtures';
import { MembershipService } from './membership.service';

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

  const membershipRepo: jest.Mocked<MembershipRepository> = {
    findById: jest.fn(),
    findOne: jest.fn(),
    findActiveByUserAndOrg: jest.fn(),
    findActiveOrganizationsOfUser: jest.fn(),
    countActiveByRole: jest.fn(),
    listByOrganization: jest.fn(),
    isActiveAthleteOf: jest.fn(),
    listActiveAthleteProfileIds: jest.fn(),
    findSharedStaffOrganizations: jest.fn(),
    save: jest.fn(),
    saveMany: jest.fn(),
  };

  const eventEmitter = {
    emitAsync: jest.fn().mockResolvedValue([]),
  } as unknown as jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

  const service = new MembershipService(
    membershipRepo,
    new RolePolicyService(),
    eventEmitter as unknown as EventEmitter2,
    uow,
    clock,
  );

  return { service, membershipRepo, eventEmitter, uowFinishSpy };
}

describe('MembershipService', () => {
  const orgId = '00000000-0000-4000-8000-000000000021';
  const presidentActor = { userId: 'pres-1', roles: [MembershipRole.PRESIDENT] };
  const coachActor = { userId: 'coach-1', roles: [MembershipRole.COACH] };

  it('[IAM-MEMS-01] should allow COACH to revoke ATHLETE membership and emit iam.membership.revoked post-commit', async () => {
    const { service, membershipRepo, eventEmitter, uowFinishSpy } = setup();
    const target = aMembership({ organizationId: orgId, role: MembershipRole.ATHLETE });
    membershipRepo.findById.mockResolvedValue(target);

    const view = await service.revoke(coachActor, orgId, target.id);

    expect(view.status).toBe(MembershipStatus.REVOKED);
    expect(view.updatedBy).toBe('coach-1');
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
      IAM_EVENTS.MEMBERSHIP_REVOKED,
      expect.objectContaining({
        membershipId: target.id,
        organizationId: orgId,
        role: MembershipRole.ATHLETE,
        revokedBy: 'coach-1',
      }),
    );
    expect(eventEmitter.emitAsync.mock.invocationCallOrder[0]).toBeGreaterThan(
      uowFinishSpy.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('[IAM-MEMS-02] should allow PRESIDENT to revoke COACH membership', async () => {
    const { service, membershipRepo } = setup();
    const target = aMembership({ organizationId: orgId, role: MembershipRole.COACH });
    membershipRepo.findById.mockResolvedValue(target);

    const view = await service.revoke(presidentActor, orgId, target.id);
    expect(view.status).toBe(MembershipStatus.REVOKED);
  });

  it('[IAM-MEMS-03] should deny COACH from revoking COACH or PRESIDENT with MEMBERSHIP_REVOKE_NOT_ALLOWED', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.findById.mockResolvedValueOnce(
      aMembership({ organizationId: orgId, role: MembershipRole.COACH }),
    );
    await expect(service.revoke(coachActor, orgId, 'm1')).rejects.toMatchObject({
      code: 'MEMBERSHIP_REVOKE_NOT_ALLOWED',
    });

    membershipRepo.findById.mockResolvedValueOnce(
      aMembership({ organizationId: orgId, role: MembershipRole.PRESIDENT }),
    );
    await expect(service.revoke(coachActor, orgId, 'm2')).rejects.toMatchObject({
      code: 'MEMBERSHIP_REVOKE_NOT_ALLOWED',
    });
  });

  it('[IAM-MEMS-04] should throw MEMBERSHIP_NOT_FOUND when membership is missing or belongs to another org', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.findById.mockResolvedValueOnce(null);
    await expect(service.revoke(presidentActor, orgId, 'missing')).rejects.toMatchObject({
      code: 'MEMBERSHIP_NOT_FOUND',
    });

    membershipRepo.findById.mockResolvedValueOnce(
      aMembership({ organizationId: 'different-org' }),
    );
    await expect(service.revoke(presidentActor, orgId, 'm1')).rejects.toMatchObject({
      code: 'MEMBERSHIP_NOT_FOUND',
    });
  });

  it('[IAM-MEMS-05] should throw LAST_PRESIDENT when revoking the sole active PRESIDENT', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.findById.mockResolvedValue(
      aMembership({ organizationId: orgId, role: MembershipRole.PRESIDENT }),
    );
    membershipRepo.countActiveByRole.mockResolvedValue(1);

    await expect(service.revoke(presidentActor, orgId, 'm-pres')).rejects.toMatchObject({
      code: 'LAST_PRESIDENT',
    });
    expect(membershipRepo.save).not.toHaveBeenCalled();
  });

  it('[IAM-MEMS-06] should throw MEMBERSHIP_NOT_ACTIVE when revoking an already REVOKED membership', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.findById.mockResolvedValue(
      aMembership({
        organizationId: orgId,
        role: MembershipRole.ATHLETE,
        status: MembershipStatus.REVOKED,
      }),
    );

    await expect(service.revoke(coachActor, orgId, 'm1')).rejects.toMatchObject({
      code: 'MEMBERSHIP_NOT_ACTIVE',
    });
  });

  it('[IAM-MEMS-07] should transition all active roles (e.g. COACH + ATHLETE) to LEFT on leave()', async () => {
    const { service, membershipRepo } = setup();
    const mCoach = aMembership({
      id: 'm1',
      userId: 'u1',
      organizationId: orgId,
      role: MembershipRole.COACH,
    });
    const mAth = aMembership({
      id: 'm2',
      userId: 'u1',
      organizationId: orgId,
      role: MembershipRole.ATHLETE,
    });
    membershipRepo.findActiveByUserAndOrg.mockResolvedValue([mCoach, mAth]);

    await service.leave('u1', orgId);

    expect(mCoach.status).toBe(MembershipStatus.LEFT);
    expect(mAth.status).toBe(MembershipStatus.LEFT);
    expect(membershipRepo.saveMany).toHaveBeenCalledWith([mCoach, mAth]);
  });

  it('[IAM-MEMS-08] should throw LAST_PRESIDENT without modifying memberships when sole PRESIDENT tries to leave', async () => {
    const { service, membershipRepo } = setup();
    const mPres = aMembership({
      userId: 'u-pres',
      organizationId: orgId,
      role: MembershipRole.PRESIDENT,
    });
    membershipRepo.findActiveByUserAndOrg.mockResolvedValue([mPres]);
    membershipRepo.countActiveByRole.mockResolvedValue(1);

    await expect(service.leave('u-pres', orgId)).rejects.toMatchObject({
      code: 'LAST_PRESIDENT',
    });
    expect(mPres.status).toBe(MembershipStatus.ACTIVE);
    expect(membershipRepo.saveMany).not.toHaveBeenCalled();
  });

  it('[IAM-MEMS-09] should allow PRESIDENT to leave when there are 2 active PRESIDENTs', async () => {
    const { service, membershipRepo } = setup();
    const mPres = aMembership({
      userId: 'u-pres',
      organizationId: orgId,
      role: MembershipRole.PRESIDENT,
    });
    membershipRepo.findActiveByUserAndOrg.mockResolvedValue([mPres]);
    membershipRepo.countActiveByRole.mockResolvedValue(2);

    await service.leave('u-pres', orgId);

    expect(mPres.status).toBe(MembershipStatus.LEFT);
    expect(membershipRepo.saveMany).toHaveBeenCalledTimes(1);
  });

  it('[IAM-MEMS-10] should throw MEMBERSHIP_NOT_FOUND on leave() when user has no active memberships in org', async () => {
    const { service, membershipRepo } = setup();
    membershipRepo.findActiveByUserAndOrg.mockResolvedValue([]);

    await expect(service.leave('u1', orgId)).rejects.toMatchObject({
      code: 'MEMBERSHIP_NOT_FOUND',
    });
  });
});
