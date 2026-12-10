import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { AthleteProfile } from '../../../domain/entities/athlete-profile.entity';
import type { Gender } from '../../../domain/enums/gender.enum';
import type {
  AthleteProfileRepository,
  AthleteProfileWithName,
} from '../../../domain/repositories/athlete-profile.repository.interface';
import { AthleteProfileOrmEntity } from '../entities/athlete-profile.orm-entity';
import { AthleteProfileMapper } from '../mappers/athlete-profile.mapper';

@Injectable()
export class TypeOrmAthleteProfileRepository implements AthleteProfileRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<AthleteProfile | null> {
    const orm = await this.tem
      .getManager()
      .findOne(AthleteProfileOrmEntity, { where: { id } });
    return orm ? AthleteProfileMapper.toDomain(orm) : null;
  }

  async findByUserId(userId: string): Promise<AthleteProfile | null> {
    const orm = await this.tem
      .getManager()
      .findOne(AthleteProfileOrmEntity, { where: { userId } });
    return orm ? AthleteProfileMapper.toDomain(orm) : null;
  }

  async findByIds(ids: readonly string[]): Promise<AthleteProfileWithName[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows: Array<{
      id: string;
      user_id: string;
      first_name: string;
      last_name: string;
      birth_date: string | null;
      gender: Gender | null;
      category: string | null;
    }> = await this.tem.getManager().query(
      `SELECT ap.id,
              ap.user_id,
              u.first_name,
              u.last_name,
              ap.birth_date::text AS birth_date,
              ap.gender,
              ap.category
       FROM iam.athlete_profiles ap
       JOIN iam.users u ON u.id = ap.user_id
       WHERE ap.id = ANY($1::uuid[])`,
      [ids],
    );

    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      firstName: row.first_name,
      lastName: row.last_name,
      birthDate: row.birth_date,
      gender: row.gender,
      category: row.category,
    }));
  }

  async save(profile: AthleteProfile): Promise<void> {
    await this.tem
      .getManager()
      .save(AthleteProfileOrmEntity, AthleteProfileMapper.toOrm(profile));
  }
}
