import { MembershipRole } from '../enums/membership-role.enum';

export class RolePolicyService {
  isStaff(roles: readonly MembershipRole[]): boolean {
    return (
      roles.includes(MembershipRole.COACH) || roles.includes(MembershipRole.PRESIDENT)
    );
  }

  canInvite(actorRoles: readonly MembershipRole[], targetRole: MembershipRole): boolean {
    if (actorRoles.includes(MembershipRole.PRESIDENT)) {
      return true;
    }
    if (actorRoles.includes(MembershipRole.COACH)) {
      return targetRole === MembershipRole.ATHLETE;
    }
    return false;
  }

  canRevoke(actorRoles: readonly MembershipRole[], targetRole: MembershipRole): boolean {
    return this.canInvite(actorRoles, targetRole);
  }
}
