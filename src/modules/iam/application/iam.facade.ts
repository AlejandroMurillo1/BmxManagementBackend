import { Inject, Injectable } from '@nestjs/common';
import type { MembershipRole } from '../domain/enums/membership-role.enum';
import {
  ATHLETE_PROFILE_REPOSITORY,
  type AthleteProfileRepository,
} from '../domain/repositories/athlete-profile.repository.interface';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '../domain/repositories/membership.repository.interface';
import {
  ORGANIZATION_REPOSITORY,
  type OrganizationRepository,
} from '../domain/repositories/organization.repository.interface';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../domain/repositories/user.repository.interface';
import { AthleteReadScopeService } from '../domain/services/athlete-read-scope.service';
import { RolePolicyService } from '../domain/services/role-policy.service';
import type {
  AthleteProfileSummary,
  AthleteReadScope,
  AuthContext,
  OrganizationAccess,
  OrganizationSummary,
  RecordAccessTarget,
  UserSummary,
} from './iam.facade.types';

@Injectable()
export class IamFacade {
  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepo: UserRepository,
    @Inject(ATHLETE_PROFILE_REPOSITORY)
    private readonly athleteProfileRepo: AthleteProfileRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgRepo: OrganizationRepository,
    @Inject(MEMBERSHIP_REPOSITORY) private readonly membershipRepo: MembershipRepository,
    private readonly rolePolicy: RolePolicyService,
    private readonly athleteReadScope: AthleteReadScopeService,
  ) {}

  async getAuthContext(userId: string): Promise<AuthContext | null> {
    return this.userRepo.findAuthContext(userId);
  }

  async getUserSummary(userId: string): Promise<UserSummary | null> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      return null;
    }
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
    };
  }

  async getAthleteProfile(athleteProfileId: string): Promise<AthleteProfileSummary | null> {
    const rows = await this.athleteProfileRepo.findByIds([athleteProfileId]);
    return rows[0] ?? null;
  }

  async getAthleteProfileByUserId(userId: string): Promise<AthleteProfileSummary | null> {
    const profile = await this.athleteProfileRepo.findByUserId(userId);
    if (!profile) {
      return null;
    }
    return this.getAthleteProfile(profile.id);
  }

  async getAthleteProfiles(athleteProfileIds: string[]): Promise<AthleteProfileSummary[]> {
    if (athleteProfileIds.length === 0) {
      return [];
    }
    return this.athleteProfileRepo.findByIds(athleteProfileIds);
  }

  async getOrganization(organizationId: string): Promise<OrganizationSummary | null> {
    const org = await this.orgRepo.findById(organizationId);
    if (!org) {
      return null;
    }
    return {
      id: org.id,
      name: org.name,
      type: org.type,
      city: org.city,
      isActive: org.isActive,
    };
  }

  async getOrganizationAccess(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationAccess | null> {
    const org = await this.orgRepo.findById(organizationId);
    if (!org) {
      return null;
    }
    const memberships = await this.membershipRepo.findActiveByUserAndOrg(
      userId,
      organizationId,
    );
    return {
      organizationId: org.id,
      organizationType: org.type,
      roles: memberships.map((m) => m.role),
    };
  }

  async getActiveRoles(userId: string, organizationId: string): Promise<MembershipRole[]> {
    const memberships = await this.membershipRepo.findActiveByUserAndOrg(
      userId,
      organizationId,
    );
    return memberships.map((m) => m.role);
  }

  async isStaffOf(userId: string, organizationId: string): Promise<boolean> {
    const roles = await this.getActiveRoles(userId, organizationId);
    return this.rolePolicy.isStaff(roles);
  }

  async isActiveAthleteOf(
    athleteProfileId: string,
    organizationId: string,
  ): Promise<boolean> {
    return this.membershipRepo.isActiveAthleteOf(athleteProfileId, organizationId);
  }

  async listActiveAthleteProfileIds(organizationId: string): Promise<string[]> {
    return this.membershipRepo.listActiveAthleteProfileIds(organizationId);
  }

  async isStaffOfAthlete(actorUserId: string, athleteProfileId: string): Promise<boolean> {
    const shared = await this.membershipRepo.findSharedStaffOrganizations(
      actorUserId,
      athleteProfileId,
    );
    return shared.length > 0;
  }

  async canManageAthlete(actorUserId: string, athleteProfileId: string): Promise<boolean> {
    const profile = await this.athleteProfileRepo.findById(athleteProfileId);
    if (!profile) {
      return false;
    }
    if (profile.userId === actorUserId) {
      return true;
    }
    return this.isStaffOfAthlete(actorUserId, athleteProfileId);
  }

  async getAthleteReadScope(
    viewerUserId: string,
    athleteProfileId: string,
  ): Promise<AthleteReadScope> {
    const profile = await this.athleteProfileRepo.findById(athleteProfileId);
    if (!profile) {
      return { kind: 'NONE' };
    }
    if (profile.userId === viewerUserId) {
      return this.athleteReadScope.resolve({
        isOwner: true,
        sharedStaffOrganizations: [],
      });
    }
    const sharedStaffOrganizations = await this.membershipRepo.findSharedStaffOrganizations(
      viewerUserId,
      athleteProfileId,
    );
    return this.athleteReadScope.resolve({
      isOwner: false,
      sharedStaffOrganizations,
    });
  }

  async canReadAthleteRecord(
    viewerUserId: string,
    athleteProfileId: string,
    target: RecordAccessTarget,
  ): Promise<boolean> {
    const scope = await this.getAthleteReadScope(viewerUserId, athleteProfileId);
    return this.athleteReadScope.canRead(scope, target);
  }
}
