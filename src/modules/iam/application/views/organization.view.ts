import type { MembershipRole } from '../../domain/enums/membership-role.enum';
import type { OrganizationType } from '../../domain/enums/organization-type.enum';

export interface OrganizationView {
  id: string;
  name: string;
  type: OrganizationType;
  city: string | null;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
}

export interface UserOrganizationView {
  organization: OrganizationView;
  roles: MembershipRole[];
}
