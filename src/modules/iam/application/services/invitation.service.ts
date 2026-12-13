import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppConfigService } from '../../../../config/app-config.service';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { GoneError } from '../../../../shared/domain/errors/domain-error';
import { AthleteProfile } from '../../domain/entities/athlete-profile.entity';
import { Invitation } from '../../domain/entities/invitation.entity';
import { OrganizationMembership } from '../../domain/entities/organization-membership.entity';
import { normalizeAndValidateEmail } from '../../domain/entities/user.entity';
import { InvitationStatus } from '../../domain/enums/invitation-status.enum';
import { MembershipRole } from '../../domain/enums/membership-role.enum';
import { OrganizationType } from '../../domain/enums/organization-type.enum';
import { IamErrors } from '../../domain/errors/iam.errors';
import {
  IAM_EVENTS,
  type InvitationCreatedEvent,
} from '../../domain/events/invitation-created.event';
import {
  ATHLETE_PROFILE_REPOSITORY,
  type AthleteProfileRepository,
} from '../../domain/repositories/athlete-profile.repository.interface';
import {
  INVITATION_REPOSITORY,
  type InvitationRepository,
} from '../../domain/repositories/invitation.repository.interface';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '../../domain/repositories/membership.repository.interface';
import {
  ORGANIZATION_REPOSITORY,
  type OrganizationRepository,
} from '../../domain/repositories/organization.repository.interface';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../domain/repositories/user.repository.interface';
import { RolePolicyService } from '../../domain/services/role-policy.service';
import {
  INVITATION_TOKEN_SERVICE,
  type InvitationTokenService,
} from '../ports/invitation-token.port';
import type {
  CreatedInvitationView,
  InvitationView,
  MyInvitationView,
} from '../views/invitation.view';
import type { MembershipView } from '../views/membership.view';

export interface OrgStaffActor {
  userId: string;
  roles: readonly MembershipRole[];
}

export interface CreateInvitationServiceInput {
  invitedEmail: string;
  targetRole: MembershipRole;
}

export interface AcceptingUserActor {
  userId: string;
  email: string;
}

@Injectable()
export class InvitationService {
  constructor(
    @Inject(INVITATION_REPOSITORY) private readonly invitationRepo: InvitationRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgRepo: OrganizationRepository,
    @Inject(MEMBERSHIP_REPOSITORY) private readonly membershipRepo: MembershipRepository,
    @Inject(USER_REPOSITORY) private readonly userRepo: UserRepository,
    @Inject(ATHLETE_PROFILE_REPOSITORY)
    private readonly athleteProfileRepo: AthleteProfileRepository,
    private readonly rolePolicy: RolePolicyService,
    @Inject(INVITATION_TOKEN_SERVICE)
    private readonly tokenService: InvitationTokenService,
    private readonly eventEmitter: EventEmitter2,
    private readonly config: AppConfigService,
    @Inject(UNIT_OF_WORK) private readonly uow: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(
    actor: OrgStaffActor,
    organizationId: string,
    input: CreateInvitationServiceInput,
  ): Promise<CreatedInvitationView> {
    if (!this.rolePolicy.canInvite(actor.roles, input.targetRole)) {
      throw IamErrors.invitationRoleNotAllowed();
    }

    const org = await this.orgRepo.findById(organizationId);
    if (!org) {
      throw IamErrors.organizationNotFound();
    }
    if (!org.isActive) {
      throw IamErrors.organizationInactive();
    }

    const normalizedEmail = normalizeAndValidateEmail(input.invitedEmail);

    const existingPending = await this.invitationRepo.findPending(
      organizationId,
      normalizedEmail,
      input.targetRole,
    );
    if (existingPending) {
      throw IamErrors.invitationAlreadyPending();
    }

    const existingUser = await this.userRepo.findByEmail(normalizedEmail);
    if (existingUser) {
      const existingMembership = await this.membershipRepo.findOne(
        existingUser.id,
        organizationId,
        input.targetRole,
      );
      if (existingMembership?.isActive()) {
        throw IamErrors.alreadyMember();
      }
    }

    const { plain, hash } = this.tokenService.generate();
    const invitation = Invitation.create(
      {
        organizationId,
        invitedEmail: normalizedEmail,
        targetRole: input.targetRole,
        tokenHash: hash,
        invitedBy: actor.userId,
        ttlDays: this.config.invitationTtlDays,
      },
      this.clock,
    );

    await this.uow.run(async () => {
      await this.invitationRepo.save(invitation);
    });

    const eventPayload: InvitationCreatedEvent = {
      invitationId: invitation.id,
      organizationId,
      invitedEmail: invitation.invitedEmail,
      targetRole: invitation.targetRole,
      invitedBy: actor.userId,
      expiresAt: invitation.expiresAt.toISOString(),
    };
    await this.eventEmitter.emitAsync(IAM_EVENTS.INVITATION_CREATED, eventPayload);

    return {
      invitation: this.toInvitationView(invitation),
      token: plain,
    };
  }

  async accept(actor: AcceptingUserActor, plainToken: string): Promise<MembershipView> {
    const tokenHash = this.tokenService.hash(plainToken);
    const invitation = await this.invitationRepo.findByTokenHash(tokenHash);
    if (!invitation) {
      throw IamErrors.invitationNotFound();
    }

    return this.acceptResolvedInvitation(actor, invitation);
  }

  async acceptById(actor: AcceptingUserActor, invitationId: string): Promise<MembershipView> {
    const invitation = await this.invitationRepo.findById(invitationId);
    if (!invitation) {
      throw IamErrors.invitationNotFound();
    }

    return this.acceptResolvedInvitation(actor, invitation);
  }

  async declineById(actor: AcceptingUserActor, invitationId: string): Promise<InvitationView> {
    const invitation = await this.invitationRepo.findById(invitationId);
    if (!invitation) {
      throw IamErrors.invitationNotFound();
    }

    try {
      invitation.decline(actor.email, this.clock.now());
    } catch (err) {
      if (err instanceof GoneError && err.code === 'INVITATION_EXPIRED') {
        await this.invitationRepo.save(invitation);
      }
      throw err;
    }

    await this.invitationRepo.save(invitation);
    return this.toInvitationView(invitation);
  }

  async listMine(email: string, status?: InvitationStatus): Promise<MyInvitationView[]> {
    const normalizedEmail = normalizeAndValidateEmail(email);
    const now = this.clock.now();
    const items = await this.invitationRepo.listByInvitedEmail(normalizedEmail);

    const views: MyInvitationView[] = items.map((item) => {
      const base = this.toInvitationView(item.invitation);
      const effectiveStatus =
        base.status === InvitationStatus.PENDING && item.invitation.isExpired(now)
          ? InvitationStatus.EXPIRED
          : base.status;
      return {
        ...base,
        status: effectiveStatus,
        organizationName: item.organizationName,
        organizationType: item.organizationType,
        organizationCity: item.organizationCity,
      };
    });

    if (status) {
      return views.filter((view) => view.status === status);
    }
    return views;
  }

  private async acceptResolvedInvitation(
    actor: AcceptingUserActor,
    invitation: Invitation,
  ): Promise<MembershipView> {
    try {
      invitation.accept(actor.email, this.clock.now());
    } catch (err) {
      if (err instanceof GoneError && err.code === 'INVITATION_EXPIRED') {
        await this.invitationRepo.save(invitation);
      }
      throw err;
    }

    const org = await this.orgRepo.findById(invitation.organizationId);
    if (!org) {
      throw IamErrors.organizationNotFound();
    }
    if (!org.isActive) {
      throw IamErrors.organizationInactive();
    }

    const membership = await this.uow.run(async () => {
      if (
        invitation.targetRole === MembershipRole.ATHLETE &&
        org.type === OrganizationType.CLUB
      ) {
        const activeOrgs = await this.membershipRepo.findActiveOrganizationsOfUser(
          actor.userId,
        );
        const alreadyInAnotherClub = activeOrgs.some(
          (entry) =>
            entry.organization.type === OrganizationType.CLUB &&
            entry.organization.id !== org.id &&
            entry.roles.includes(MembershipRole.ATHLETE),
        );
        if (alreadyInAnotherClub) {
          throw IamErrors.athleteAlreadyInClub();
        }
      }

      const existing = await this.membershipRepo.findOne(
        actor.userId,
        invitation.organizationId,
        invitation.targetRole,
      );

      let targetMembership: OrganizationMembership;
      if (existing) {
        if (existing.isActive()) {
          throw IamErrors.alreadyMember();
        }
        existing.reactivate(invitation.invitedBy, this.clock);
        targetMembership = existing;
      } else {
        targetMembership = OrganizationMembership.create(
          {
            userId: actor.userId,
            organizationId: invitation.organizationId,
            role: invitation.targetRole,
          },
          this.clock,
        );
      }

      if (invitation.targetRole === MembershipRole.ATHLETE) {
        const profile = await this.athleteProfileRepo.findByUserId(actor.userId);
        if (!profile) {
          await this.athleteProfileRepo.save(
            AthleteProfile.create({ userId: actor.userId }, this.clock),
          );
        }
      }

      await this.membershipRepo.save(targetMembership);
      await this.invitationRepo.save(invitation);
      return targetMembership;
    });

    return membership.toSnapshot();
  }

  async revoke(
    actor: OrgStaffActor,
    organizationId: string,
    invitationId: string,
  ): Promise<InvitationView> {
    const invitation = await this.invitationRepo.findById(invitationId);
    if (!invitation || invitation.organizationId !== organizationId) {
      throw IamErrors.invitationNotFound();
    }

    if (!this.rolePolicy.canInvite(actor.roles, invitation.targetRole)) {
      throw IamErrors.invitationRoleNotAllowed();
    }

    invitation.revoke();
    await this.invitationRepo.save(invitation);
    return this.toInvitationView(invitation);
  }

  async list(organizationId: string, status?: InvitationStatus): Promise<InvitationView[]> {
    const invitations = await this.invitationRepo.listByOrganization(organizationId, status);
    return invitations.map((inv) => this.toInvitationView(inv));
  }

  private toInvitationView(invitation: Invitation): InvitationView {
    return {
      id: invitation.id,
      organizationId: invitation.organizationId,
      invitedEmail: invitation.invitedEmail,
      targetRole: invitation.targetRole,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      invitedBy: invitation.invitedBy,
      createdAt: invitation.createdAt,
    };
  }
}
