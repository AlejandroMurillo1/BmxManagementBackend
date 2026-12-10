import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import type { MembershipRole } from '../../../domain/enums/membership-role.enum';
import type { MembershipStatus } from '../../../domain/enums/membership-status.enum';
import { OrganizationOrmEntity } from './organization.orm-entity';
import { UserOrmEntity } from './user.orm-entity';

@Entity({ schema: 'iam', name: 'organization_memberships' })
export class OrganizationMembershipOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId!: string;

  @Column({ name: 'role', type: 'varchar', length: 10 })
  role!: MembershipRole;

  @Column({ name: 'status', type: 'varchar', length: 10, default: 'ACTIVE' })
  status!: MembershipStatus;

  @Column({ name: 'joined_at', type: 'timestamptz' })
  joinedAt!: Date;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy!: string | null;

  @ManyToOne(() => UserOrmEntity, (user) => user.memberships)
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserOrmEntity>;

  @ManyToOne(() => OrganizationOrmEntity, (org) => org.memberships)
  @JoinColumn({ name: 'organization_id' })
  organization?: Relation<OrganizationOrmEntity>;
}
