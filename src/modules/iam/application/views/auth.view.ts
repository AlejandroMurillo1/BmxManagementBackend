import type { MembershipRole } from '../../domain/enums/membership-role.enum';
import type { OrganizationType } from '../../domain/enums/organization-type.enum';
import type { AthleteProfileView } from './athlete-profile.view';

export interface AuthUserView {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUserView;
  athleteProfileId: string | null;
}

export interface MeMembershipView {
  organizationId: string;
  organizationName: string;
  organizationType: OrganizationType;
  role: MembershipRole;
}

export interface MeView {
  user: AuthUserView;
  athleteProfile: AthleteProfileView | null;
  memberships: MeMembershipView[];
}
