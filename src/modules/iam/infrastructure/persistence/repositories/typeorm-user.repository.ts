import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { User } from '../../../domain/entities/user.entity';
import type {
  UserAuthContextRow,
  UserRepository,
} from '../../../domain/repositories/user.repository.interface';
import { UserOrmEntity } from '../entities/user.orm-entity';
import { UserMapper } from '../mappers/user.mapper';

@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<User | null> {
    const orm = await this.tem.getManager().findOne(UserOrmEntity, { where: { id } });
    return orm ? UserMapper.toDomain(orm) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const orm = await this.tem
      .getManager()
      .findOne(UserOrmEntity, { where: { email: email.trim().toLowerCase() } });
    return orm ? UserMapper.toDomain(orm) : null;
  }

  async existsByEmail(email: string): Promise<boolean> {
    return this.tem
      .getManager()
      .exists(UserOrmEntity, { where: { email: email.trim().toLowerCase() } });
  }

  async findAuthContext(userId: string): Promise<UserAuthContextRow | null> {
    const rows: Array<{
      user_id: string;
      email: string;
      is_active: boolean;
      athlete_profile_id: string | null;
    }> = await this.tem.getManager().query(
      `SELECT u.id AS user_id,
              u.email AS email,
              u.is_active AS is_active,
              ap.id AS athlete_profile_id
       FROM iam.users u
       LEFT JOIN iam.athlete_profiles ap ON ap.user_id = u.id
       WHERE u.id = $1`,
      [userId],
    );

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      userId: row.user_id,
      email: row.email,
      isActive: row.is_active,
      athleteProfileId: row.athlete_profile_id,
    };
  }

  async save(user: User): Promise<void> {
    await this.tem.getManager().save(UserOrmEntity, UserMapper.toOrm(user));
  }
}
