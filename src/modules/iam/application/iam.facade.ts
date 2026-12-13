import { Injectable } from '@nestjs/common';
import type { MembershipRole } from '../domain/enums/membership-role.enum';
import type {
  AthleteProfileSummary,
  AthleteReadScope,
  AuthContext,
  OrganizationAccess,
  OrganizationSummary,
  RecordAccessTarget,
  UserSummary,
} from './iam.facade.types';
import { AccessControlService } from './services/access-control.service';
import { AthleteProfileService } from './services/athlete-profile.service';
import { OrganizationService } from './services/organization.service';
import { UserService } from './services/user.service';

@Injectable()
export class IamFacade {
  constructor(
    private readonly userService: UserService,
    private readonly athleteProfileService: AthleteProfileService,
    private readonly organizationService: OrganizationService,
    private readonly accessControlService: AccessControlService,
  ) {}

  async getAuthContext(userId: string): Promise<AuthContext | null> {
    return this.userService.getAuthContext(userId);
  }

  async getUserSummary(userId: string): Promise<UserSummary | null> {
    return this.userService.getUserSummary(userId);
  }

  async getAthleteProfile(athleteProfileId: string): Promise<AthleteProfileSummary | null> {
    return this.athleteProfileService.findSummaryById(athleteProfileId);
  }

  async getAthleteProfileByUserId(userId: string): Promise<AthleteProfileSummary | null> {
    return this.athleteProfileService.findSummaryByUserId(userId);
  }

  async getAthleteProfiles(athleteProfileIds: string[]): Promise<AthleteProfileSummary[]> {
    return this.athleteProfileService.findSummariesByIds(athleteProfileIds);
  }

  async getOrganization(organizationId: string): Promise<OrganizationSummary | null> {
    return this.organizationService.findSummaryById(organizationId);
  }

  async getOrganizationAccess(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationAccess | null> {
    return this.accessControlService.getOrganizationAccess(userId, organizationId);
  }

  async getActiveRoles(userId: string, organizationId: string): Promise<MembershipRole[]> {
    return this.accessControlService.getActiveRoles(userId, organizationId);
  }

  async isStaffOf(userId: string, organizationId: string): Promise<boolean> {
    return this.accessControlService.isStaffOf(userId, organizationId);
  }

  async isActiveAthleteOf(
    athleteProfileId: string,
    organizationId: string,
  ): Promise<boolean> {
    return this.accessControlService.isActiveAthleteOf(athleteProfileId, organizationId);
  }

  async listActiveAthleteProfileIds(organizationId: string): Promise<string[]> {
    return this.accessControlService.listActiveAthleteProfileIds(organizationId);
  }

  async isStaffOfAthlete(actorUserId: string, athleteProfileId: string): Promise<boolean> {
    return this.accessControlService.isStaffOfAthlete(actorUserId, athleteProfileId);
  }

  async canManageAthlete(actorUserId: string, athleteProfileId: string): Promise<boolean> {
    return this.accessControlService.canManageAthlete(actorUserId, athleteProfileId);
  }

  async getAthleteReadScope(
    viewerUserId: string,
    athleteProfileId: string,
  ): Promise<AthleteReadScope> {
    return this.accessControlService.getAthleteReadScope(viewerUserId, athleteProfileId);
  }

  async canReadAthleteRecord(
    viewerUserId: string,
    athleteProfileId: string,
    target: RecordAccessTarget,
  ): Promise<boolean> {
    return this.accessControlService.canReadAthleteRecord(
      viewerUserId,
      athleteProfileId,
      target,
    );
  }
}
