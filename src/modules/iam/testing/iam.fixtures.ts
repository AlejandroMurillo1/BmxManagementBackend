import { AthleteProfile, type AthleteProfileProps } from '../domain/entities/athlete-profile.entity';
import { Invitation, type InvitationProps } from '../domain/entities/invitation.entity';
import {
  OrganizationMembership,
  type OrganizationMembershipProps,
} from '../domain/entities/organization-membership.entity';
import { Organization, type OrganizationProps } from '../domain/entities/organization.entity';
import { User, type UserProps } from '../domain/entities/user.entity';
import { Gender } from '../domain/enums/gender.enum';
import { InvitationStatus } from '../domain/enums/invitation-status.enum';
import { MembershipRole } from '../domain/enums/membership-role.enum';
import { MembershipStatus } from '../domain/enums/membership-status.enum';
import { OrganizationType } from '../domain/enums/organization-type.enum';

const DEFAULT_DATE = new Date('2026-01-15T12:00:00.000Z');
const DEFAULT_EXPIRY = new Date('2026-01-22T12:00:00.000Z');

export function aUser(overrides: Partial<UserProps> = {}): User {
  return User.restore({
    id: '00000000-0000-4000-8000-000000000001',
    email: 'rider@bmx.co',
    passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$hash',
    firstName: 'Mariana',
    lastName: 'Pajon',
    isActive: true,
    createdAt: DEFAULT_DATE,
    updatedAt: DEFAULT_DATE,
    ...overrides,
  });
}

export function anAthleteProfile(overrides: Partial<AthleteProfileProps> = {}): AthleteProfile {
  return AthleteProfile.restore({
    id: '00000000-0000-4000-8000-000000000011',
    userId: '00000000-0000-4000-8000-000000000001',
    birthDate: '2000-10-10',
    gender: Gender.FEMALE,
    category: 'Elite Women',
    createdAt: DEFAULT_DATE,
    updatedAt: DEFAULT_DATE,
    ...overrides,
  });
}

export function anOrganization(overrides: Partial<OrganizationProps> = {}): Organization {
  return Organization.restore({
    id: '00000000-0000-4000-8000-000000000021',
    name: 'Club BMX Antioquia',
    type: OrganizationType.CLUB,
    city: 'Medellín',
    isActive: true,
    createdBy: '00000000-0000-4000-8000-000000000001',
    createdAt: DEFAULT_DATE,
    ...overrides,
  });
}

export function aMembership(
  overrides: Partial<OrganizationMembershipProps> = {},
): OrganizationMembership {
  return OrganizationMembership.restore({
    id: '00000000-0000-4000-8000-000000000031',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000021',
    role: MembershipRole.ATHLETE,
    status: MembershipStatus.ACTIVE,
    joinedAt: DEFAULT_DATE,
    updatedBy: null,
    ...overrides,
  });
}

export function anInvitation(overrides: Partial<InvitationProps> = {}): Invitation {
  return Invitation.restore({
    id: '00000000-0000-4000-8000-000000000041',
    organizationId: '00000000-0000-4000-8000-000000000021',
    invitedEmail: 'invitee@bmx.co',
    targetRole: MembershipRole.ATHLETE,
    token: 'a'.repeat(64),
    status: InvitationStatus.PENDING,
    expiresAt: DEFAULT_EXPIRY,
    invitedBy: '00000000-0000-4000-8000-000000000001',
    createdAt: DEFAULT_DATE,
    ...overrides,
  });
}
