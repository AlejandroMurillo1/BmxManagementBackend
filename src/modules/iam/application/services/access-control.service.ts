import { Inject, Injectable } from '@nestjs/common';
import type { MembershipRole } from '../../domain/enums/membership-role.enum';
import {
  ATHLETE_PROFILE_REPOSITORY,
  type AthleteProfileRepository,
} from '../../domain/repositories/athlete-profile.repository.interface';
import {
  MEMBERSHIP_REPOSITORY,
  type MembershipRepository,
} from '../../domain/repositories/membership.repository.interface';
import {
  ORGANIZATION_REPOSITORY,
  type OrganizationRepository,
} from '../../domain/repositories/organization.repository.interface';
import { AthleteReadScopeService } from '../../domain/services/athlete-read-scope.service';
import { RolePolicyService } from '../../domain/services/role-policy.service';
import type {
  AthleteReadScope,
  OrganizationAccess,
  RecordAccessTarget,
} from '../iam.facade.types';

@Injectable()
export class AccessControlService {
  constructor(
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgRepo: OrganizationRepository,
    @Inject(ATHLETE_PROFILE_REPOSITORY)
    private readonly athleteProfileRepo: AthleteProfileRepository,
    @Inject(MEMBERSHIP_REPOSITORY) private readonly membershipRepo: MembershipRepository,
    private readonly rolePolicy: RolePolicyService,
    private readonly athleteReadScope: AthleteReadScopeService,
  ) {}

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
