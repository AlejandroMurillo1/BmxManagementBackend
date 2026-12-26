import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { IamErrors } from '../../domain/errors/iam.errors';
import { IAM_EVENTS } from '../../domain/events/invitation-created.event';
import type { MembershipRevokedEvent } from '../../domain/events/membership-revoked.event';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '../../domain/repositories/membership.repository.interface';
import { RolePolicyService } from '../../domain/services/role-policy.service';
import type { MembershipView } from '../views/membership.view';
import type { OrgStaffActor } from './invitation.service';

@Injectable()
export class MembershipService {
  constructor(
    @Inject(MEMBERSHIP_REPOSITORY) private readonly membershipRepo: MembershipRepository,
    private readonly rolePolicy: RolePolicyService,
    private readonly eventEmitter: EventEmitter2,
    @Inject(UNIT_OF_WORK) private readonly uow: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async revoke(
    actor: OrgStaffActor,
    organizationId: string,
    membershipId: string,
  ): Promise<MembershipView> {
    const membership = await this.membershipRepo.findById(membershipId);
    if (!membership || membership.organizationId !== organizationId) {
      throw IamErrors.membershipNotFound();
    }

    if (!this.rolePolicy.canRevoke(actor.roles, membership.role)) {
      throw IamErrors.membershipRevokeNotAllowed();
    }

    await this.uow.run(async () => {
      if (membership.isActive() && membership.role === MembershipRole.PRESIDENT) {
        const activePresidents = await this.membershipRepo.countActiveByRole(
          organizationId,
          MembershipRole.PRESIDENT,
        );
        if (activePresidents <= 1) {
          throw IamErrors.lastPresident();
        }
      }

      membership.revoke(actor.userId);
      await this.membershipRepo.save(membership);
    });

    const eventPayload: MembershipRevokedEvent = {
      membershipId: membership.id,
      userId: membership.userId,
      organizationId: membership.organizationId,
      role: membership.role,
      revokedBy: actor.userId,
      occurredAt: this.clock.now().toISOString(),
    };
    await this.eventEmitter.emitAsync(IAM_EVENTS.MEMBERSHIP_REVOKED, eventPayload);

    return membership.toSnapshot();
  }

  async leave(actorUserId: string, organizationId: string): Promise<void> {
    await this.uow.run(async () => {
      const activeMemberships = await this.membershipRepo.findActiveByUserAndOrg(
        actorUserId,
        organizationId,
      );
      if (activeMemberships.length === 0) {
        throw IamErrors.membershipNotFound();
      }

      const holdsPresident = activeMemberships.some(
        (m) => m.role === MembershipRole.PRESIDENT,
      );
      if (holdsPresident) {
        const activePresidents = await this.membershipRepo.countActiveByRole(
          organizationId,
          MembershipRole.PRESIDENT,
        );
        if (activePresidents <= 1) {
          throw IamErrors.lastPresident();
        }
      }

      for (const membership of activeMemberships) {
        membership.leave(actorUserId);
      }

      await this.membershipRepo.saveMany(activeMemberships);
    });
  }
}
