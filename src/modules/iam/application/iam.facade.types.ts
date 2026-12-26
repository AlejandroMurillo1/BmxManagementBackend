import type { Gender } from '../domain/enums/gender.enum';
import type { MembershipRole } from '../domain/enums/membership-role.enum';
import type { OrganizationType } from '../domain/enums/organization-type.enum';

export type {
  AthleteReadScope,
  RecordAccessTarget,
} from '../domain/value-objects/athlete-read-scope';

export interface AuthContext {
  userId: string;
  email: string;
  isActive: boolean;
  athleteProfileId: string | null;
}

export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
}

export interface AthleteProfileSummary {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  gender: Gender | null;
  category: string | null;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  type: OrganizationType;
  city: string | null;
  isActive: boolean;
}

export interface OrganizationAccess {
  organizationId: string;
  organizationType: OrganizationType;
  roles: MembershipRole[];
}
