import { Column, Entity, OneToMany, OneToOne, PrimaryColumn, type Relation } from 'typeorm';
import { AthleteProfileOrmEntity } from './athlete-profile.orm-entity';
import { OrganizationMembershipOrmEntity } from './organization-membership.orm-entity';

@Entity({ schema: 'iam', name: 'users' })
export class UserOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'email', type: 'varchar', length: 254, unique: true })
  email!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ name: 'first_name', type: 'varchar', length: 100 })
  firstName!: string;

  @Column({ name: 'last_name', type: 'varchar', length: 100 })
  lastName!: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToOne(() => AthleteProfileOrmEntity, (profile) => profile.user)
  athleteProfile?: Relation<AthleteProfileOrmEntity>;

  @OneToMany(() => OrganizationMembershipOrmEntity, (membership) => membership.user)
  memberships?: Relation<OrganizationMembershipOrmEntity[]>;
}
