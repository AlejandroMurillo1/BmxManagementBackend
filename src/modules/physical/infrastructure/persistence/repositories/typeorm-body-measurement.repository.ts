import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { BodyMeasurement } from '../../../domain/entities/body-measurement.entity';
import type {
  BodyMeasurementPaginationPage,
  BodyMeasurementRepository,
  ListAthleteBodyMeasurementsFilter,
} from '../../../domain/repositories/body-measurement.repository.interface';
import { BodyMeasurementOrmEntity } from '../entities/body-measurement.orm-entity';
import { BodyMeasurementMapper } from '../mappers/body-measurement.mapper';

@Injectable()
export class TypeOrmBodyMeasurementRepository implements BodyMeasurementRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<BodyMeasurement | null> {
    const orm = await this.tem
      .getManager()
      .findOne(BodyMeasurementOrmEntity, { where: { id } });
    return orm ? BodyMeasurementMapper.toDomain(orm) : null;
  }

  async listByAthlete(
    athleteId: string,
    filter: ListAthleteBodyMeasurementsFilter,
    page: BodyMeasurementPaginationPage,
  ): Promise<{ items: BodyMeasurement[]; total: number }> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(BodyMeasurementOrmEntity, 'bm')
      .where('bm.athlete_id = :athleteId', { athleteId });

    if (filter.from !== undefined) {
      qb.andWhere('bm.recorded_at >= :from', { from: filter.from });
    }
    if (filter.to !== undefined) {
      qb.andWhere('bm.recorded_at <= :to', { to: filter.to });
    }

    qb.orderBy('bm.recorded_at', 'DESC')
      .addOrderBy('bm.created_at', 'DESC')
      .take(page.limit)
      .skip(page.offset);

    const [rows, total] = await qb.getManyAndCount();
    return {
      items: rows.map((row) => BodyMeasurementMapper.toDomain(row)),
      total,
    };
  }

  async findLatestOnOrBefore(
    athleteId: string,
    onOrBeforeDate: string,
  ): Promise<BodyMeasurement | null> {
    const orm = await this.tem
      .getManager()
      .createQueryBuilder(BodyMeasurementOrmEntity, 'bm')
      .where('bm.athlete_id = :athleteId', { athleteId })
      .andWhere('bm.recorded_at <= :onOrBeforeDate', { onOrBeforeDate })
      .orderBy('bm.recorded_at', 'DESC')
      .addOrderBy('bm.created_at', 'DESC')
      .getOne();

    return orm ? BodyMeasurementMapper.toDomain(orm) : null;
  }

  async save(measurement: BodyMeasurement): Promise<void> {
    await this.tem
      .getManager()
      .save(BodyMeasurementOrmEntity, BodyMeasurementMapper.toOrm(measurement));
  }
}
