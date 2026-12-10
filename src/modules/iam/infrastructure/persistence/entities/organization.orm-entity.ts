import { Column, Entity, OneToMany, PrimaryColumn, type Relation } from 'typeorm';
import type { OrganizationType } from '../../../domain/enums/organization-type.enum';
import { InvitationOrmEntity } from './invitation.orm-entity';
import { OrganizationMembershipOrmEntity } from './organization-membership.orm-entity';

@Entity({ schema: 'iam', name: 'organizations' })
export class OrganizationOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'type', type: 'varchar', length: 10 })
  type!: OrganizationType;

  @Column({ name: 'city', type: 'varchar', length: 100, nullable: true })
  city!: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @OneToMany(() => OrganizationMembershipOrmEntity, (membership) => membership.organization)
  memberships?: Relation<OrganizationMembershipOrmEntity[]>;

  @OneToMany(() => InvitationOrmEntity, (invitation) => invitation.organization)
  invitations?: Relation<InvitationOrmEntity[]>;
}
