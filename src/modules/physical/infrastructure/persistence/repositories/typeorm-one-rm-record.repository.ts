import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { OneRmRecord } from '../../../domain/entities/one-rm-record.entity';
import type {
  ListAthleteOneRmFilter,
  OneRmPaginationPage,
  OneRmRecordRepository,
} from '../../../domain/repositories/one-rm-record.repository.interface';
import { OneRmRecordOrmEntity } from '../entities/one-rm-record.orm-entity';
import { OneRmRecordMapper } from '../mappers/one-rm-record.mapper';

@Injectable()
export class TypeOrmOneRmRecordRepository implements OneRmRecordRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<OneRmRecord | null> {
    const orm = await this.tem
      .getManager()
      .findOne(OneRmRecordOrmEntity, { where: { id } });
    return orm ? OneRmRecordMapper.toDomain(orm) : null;
  }

  async listByAthlete(
    athleteId: string,
    filter: ListAthleteOneRmFilter,
    page: OneRmPaginationPage,
  ): Promise<{ items: OneRmRecord[]; total: number }> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(OneRmRecordOrmEntity, 'r')
      .where('r.athlete_id = :athleteId', { athleteId });

    if (filter.exerciseId !== undefined) {
      qb.andWhere('r.exercise_id = :exerciseId', { exerciseId: filter.exerciseId });
    }
    if (filter.from !== undefined) {
      qb.andWhere('r.recorded_at >= :from', { from: filter.from });
    }
    if (filter.to !== undefined) {
      qb.andWhere('r.recorded_at <= :to', { to: filter.to });
    }
    if (filter.verifiedOnly === true) {
      qb.andWhere('r.is_verified = true');
    }

    qb.orderBy('r.recorded_at', 'DESC')
      .addOrderBy('r.created_at', 'DESC')
      .take(page.limit)
      .skip(page.offset);

    const [rows, total] = await qb.getManyAndCount();
    return {
      items: rows.map((row) => OneRmRecordMapper.toDomain(row)),
      total,
    };
  }

  async findLatestPerExercise(athleteId: string): Promise<OneRmRecord[]> {
    const rows = await this.tem
      .getManager()
      .createQueryBuilder(OneRmRecordOrmEntity, 'r')
      .distinctOn(['r.exercise_id'])
      .where('r.athlete_id = :athleteId', { athleteId })
      .orderBy('r.exercise_id', 'ASC')
      .addOrderBy('r.recorded_at', 'DESC')
      .addOrderBy('r.created_at', 'DESC')
      .getMany();

    return rows.map((row) => OneRmRecordMapper.toDomain(row));
  }

  async save(record: OneRmRecord): Promise<void> {
    await this.tem
      .getManager()
      .save(OneRmRecordOrmEntity, OneRmRecordMapper.toOrm(record));
  }
}
