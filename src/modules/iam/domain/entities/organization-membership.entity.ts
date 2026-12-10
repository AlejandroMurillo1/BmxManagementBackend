import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import type { MembershipRole } from '../enums/membership-role.enum';
import { MembershipStatus } from '../enums/membership-status.enum';
import { IamErrors } from '../errors/iam.errors';

export interface OrganizationMembershipProps {
  id: string;
  userId: string;
  organizationId: string;
  role: MembershipRole;
  status: MembershipStatus;
  joinedAt: Date;
  updatedBy: string | null;
}

export interface CreateMembershipInput {
  userId: string;
  organizationId: string;
  role: MembershipRole;
}

export class OrganizationMembership {
  private constructor(private readonly props: OrganizationMembershipProps) {}

  static create(input: CreateMembershipInput, clock: Clock): OrganizationMembership {
    return new OrganizationMembership({
      id: randomUUID(),
      userId: input.userId,
      organizationId: input.organizationId,
      role: input.role,
      status: MembershipStatus.ACTIVE,
      joinedAt: clock.now(),
      updatedBy: null,
    });
  }

  static restore(props: OrganizationMembershipProps): OrganizationMembership {
    return new OrganizationMembership({
      ...props,
      joinedAt: new Date(props.joinedAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get userId(): string {
    return this.props.userId;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get role(): MembershipRole {
    return this.props.role;
  }

  get status(): MembershipStatus {
    return this.props.status;
  }

  get joinedAt(): Date {
    return new Date(this.props.joinedAt.getTime());
  }

  get updatedBy(): string | null {
    return this.props.updatedBy;
  }

  isActive(): boolean {
    return this.props.status === MembershipStatus.ACTIVE;
  }

  revoke(byUserId: string): void {
    if (!this.isActive()) {
      throw IamErrors.membershipNotActive();
    }
    this.props.status = MembershipStatus.REVOKED;
    this.props.updatedBy = byUserId;
  }

  leave(byUserId: string): void {
    if (!this.isActive()) {
      throw IamErrors.membershipNotActive();
    }
    this.props.status = MembershipStatus.LEFT;
    this.props.updatedBy = byUserId;
  }

  reactivate(byUserId: string, clock: Clock): void {
    if (this.isActive()) {
      throw IamErrors.alreadyMember();
    }
    this.props.status = MembershipStatus.ACTIVE;
    this.props.joinedAt = clock.now();
    this.props.updatedBy = byUserId;
  }

  toSnapshot(): OrganizationMembershipProps {
    return {
      ...this.props,
      joinedAt: this.joinedAt,
    };
  }
}
