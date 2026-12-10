import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import type { InvitationStatus } from '../../../domain/enums/invitation-status.enum';
import type { MembershipRole } from '../../../domain/enums/membership-role.enum';
import { OrganizationOrmEntity } from './organization.orm-entity';

@Entity({ schema: 'iam', name: 'invitations' })
export class InvitationOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId!: string;

  @Column({ name: 'invited_email', type: 'varchar', length: 254 })
  invitedEmail!: string;

  @Column({ name: 'target_role', type: 'varchar', length: 10 })
  targetRole!: MembershipRole;

  @Column({ name: 'token', type: 'varchar', length: 64, unique: true })
  token!: string;

  @Column({ name: 'status', type: 'varchar', length: 10, default: 'PENDING' })
  status!: InvitationStatus;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'invited_by', type: 'uuid' })
  invitedBy!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => OrganizationOrmEntity, (org) => org.invitations)
  @JoinColumn({ name: 'organization_id' })
  organization?: Relation<OrganizationOrmEntity>;
}
