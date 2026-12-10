import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, type Relation } from 'typeorm';
import type { Gender } from '../../../domain/enums/gender.enum';
import { UserOrmEntity } from './user.orm-entity';

@Entity({ schema: 'iam', name: 'athlete_profiles' })
export class AthleteProfileOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId!: string;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  birthDate!: string | null;

  @Column({ name: 'gender', type: 'varchar', length: 10, nullable: true })
  gender!: Gender | null;

  @Column({ name: 'category', type: 'varchar', length: 50, nullable: true })
  category!: string | null;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToOne(() => UserOrmEntity, (user) => user.athleteProfile)
  @JoinColumn({ name: 'user_id' })
  user?: Relation<UserOrmEntity>;
}
