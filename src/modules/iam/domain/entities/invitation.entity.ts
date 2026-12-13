import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import { InvitationStatus } from '../enums/invitation-status.enum';
import type { MembershipRole } from '../enums/membership-role.enum';
import { IamErrors } from '../errors/iam.errors';
import { normalizeAndValidateEmail } from './user.entity';

export interface InvitationProps {
  id: string;
  organizationId: string;
  invitedEmail: string;
  targetRole: MembershipRole;
  token: string;
  status: InvitationStatus;
  expiresAt: Date;
  invitedBy: string;
  createdAt: Date;
}

export interface CreateInvitationInput {
  organizationId: string;
  invitedEmail: string;
  targetRole: MembershipRole;
  tokenHash: string;
  invitedBy: string;
  ttlDays: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export class Invitation {
  private constructor(private readonly props: InvitationProps) {}

  static create(input: CreateInvitationInput, clock: Clock): Invitation {
    const now = clock.now();
    const expiresAt = new Date(now.getTime() + input.ttlDays * MS_PER_DAY);
    return new Invitation({
      id: randomUUID(),
      organizationId: input.organizationId,
      invitedEmail: normalizeAndValidateEmail(input.invitedEmail),
      targetRole: input.targetRole,
      token: input.tokenHash,
      status: InvitationStatus.PENDING,
      expiresAt,
      invitedBy: input.invitedBy,
      createdAt: now,
    });
  }

  static restore(props: InvitationProps): Invitation {
    return new Invitation({
      ...props,
      expiresAt: new Date(props.expiresAt.getTime()),
      createdAt: new Date(props.createdAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get invitedEmail(): string {
    return this.props.invitedEmail;
  }

  get targetRole(): MembershipRole {
    return this.props.targetRole;
  }

  get token(): string {
    return this.props.token;
  }

  get status(): InvitationStatus {
    return this.props.status;
  }

  get expiresAt(): Date {
    return new Date(this.props.expiresAt.getTime());
  }

  get invitedBy(): string {
    return this.props.invitedBy;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  isExpired(now: Date): boolean {
    return now.getTime() >= this.props.expiresAt.getTime();
  }

  markExpired(): void {
    this.props.status = InvitationStatus.EXPIRED;
  }

  accept(acceptingEmail: string, now: Date): void {
    if (this.props.status !== InvitationStatus.PENDING) {
      throw IamErrors.invitationNotPending();
    }
    if (this.isExpired(now)) {
      this.markExpired();
      throw IamErrors.invitationExpired();
    }
    if (acceptingEmail.trim().toLowerCase() !== this.props.invitedEmail) {
      throw IamErrors.invitationEmailMismatch();
    }
    this.props.status = InvitationStatus.ACCEPTED;
  }

  decline(decliningEmail: string, now: Date): void {
    if (this.props.status !== InvitationStatus.PENDING) {
      throw IamErrors.invitationNotPending();
    }
    if (this.isExpired(now)) {
      this.markExpired();
      throw IamErrors.invitationExpired();
    }
    if (decliningEmail.trim().toLowerCase() !== this.props.invitedEmail) {
      throw IamErrors.invitationEmailMismatch();
    }
    this.props.status = InvitationStatus.DECLINED;
  }

  revoke(): void {
    if (this.props.status !== InvitationStatus.PENDING) {
      throw IamErrors.invitationNotPending();
    }
    this.props.status = InvitationStatus.REVOKED;
  }

  toSnapshot(): InvitationProps {
    return {
      ...this.props,
      expiresAt: this.expiresAt,
      createdAt: this.createdAt,
    };
  }
}
