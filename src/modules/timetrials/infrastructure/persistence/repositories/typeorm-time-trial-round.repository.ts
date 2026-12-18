import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { Visibility } from '../../../../../shared/domain/visibility.enum';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { TimeTrialRound } from '../../../domain/entities/time-trial-round.entity';
import type {
  ListAthleteRoundsFilter,
  RoundPaginationPage,
  TimeTrialRoundRepository,
} from '../../../domain/repositories/time-trial-round.repository.interface';
import { TimeTrialBlockOrmEntity } from '../entities/time-trial-block.orm-entity';
import { TimeTrialRoundOrmEntity } from '../entities/time-trial-round.orm-entity';
import { TimeTrialRoundMapper } from '../mappers/time-trial-round.mapper';

@Injectable()
export class TypeOrmTimeTrialRoundRepository implements TimeTrialRoundRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<TimeTrialRound | null> {
    const orm = await this.tem
      .getManager()
      .findOne(TimeTrialRoundOrmEntity, { where: { id } });
    return orm ? TimeTrialRoundMapper.toDomain(orm) : null;
  }

  async findByIds(ids: readonly string[]): Promise<TimeTrialRound[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await this.tem.getManager().find(TimeTrialRoundOrmEntity, {
      where: { id: In([...ids]) },
      order: { roundNumber: 'ASC', id: 'ASC' },
    });
    return rows.map((row) => TimeTrialRoundMapper.toDomain(row));
  }

  async existsByBlockAthleteAndRoundNumber(
    blockId: string,
    athleteId: string,
    roundNumber: number,
  ): Promise<boolean> {
    const count = await this.tem.getManager().count(TimeTrialRoundOrmEntity, {
      where: { blockId, athleteId, roundNumber },
    });
    return count > 0;
  }

  async listByBlock(blockId: string): Promise<TimeTrialRound[]> {
    const rows = await this.tem.getManager().find(TimeTrialRoundOrmEntity, {
      where: { blockId },
      order: { athleteId: 'ASC', roundNumber: 'ASC' },
    });
    return rows.map((row) => TimeTrialRoundMapper.toDomain(row));
  }

  async listByBlocks(blockIds: readonly string[]): Promise<TimeTrialRound[]> {
    if (blockIds.length === 0) {
      return [];
    }

    const rows = await this.tem.getManager().find(TimeTrialRoundOrmEntity, {
      where: { blockId: In([...blockIds]) },
      order: { blockId: 'ASC', athleteId: 'ASC', roundNumber: 'ASC' },
    });
    return rows.map((row) => TimeTrialRoundMapper.toDomain(row));
  }

  async listByAthlete(
    athleteId: string,
    filter: ListAthleteRoundsFilter,
    page: RoundPaginationPage,
  ): Promise<{ items: TimeTrialRound[]; total: number }> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(TimeTrialRoundOrmEntity, 'r')
      .innerJoin(TimeTrialBlockOrmEntity, 'b', 'b.id = r.block_id')
      .where('r.athlete_id = :athleteId', { athleteId });

    if (filter.includeInvalid !== true) {
      qb.andWhere('r.is_valid = true');
    }

    const scope = filter.visibilityScope;
    if (!scope.includePrivate) {
      qb.andWhere('r.visibility = :orgVis', { orgVis: Visibility.ORGANIZATION });
      if (!scope.allOrigins) {
        if (scope.originOrganizationIds.length > 0) {
          qb.andWhere(
            `EXISTS (
               SELECT 1
                 FROM training.training_sessions s
                WHERE s.id = b.session_id
                  AND (s.organization_id IN (:...originOrgIds) OR s.organization_id IS NULL)
             )`,
            { originOrgIds: [...scope.originOrganizationIds] },
          );
        } else {
          qb.andWhere(
            `EXISTS (
               SELECT 1
                 FROM training.training_sessions s
                WHERE s.id = b.session_id
                  AND s.organization_id IS NULL
             )`,
          );
        }
      }
    }

    if (filter.trackId !== undefined) {
      qb.andWhere(
        `EXISTS (
           SELECT 1
             FROM training.training_sessions s
            WHERE s.id = b.session_id
              AND s.track_id = :trackId
         )`,
        { trackId: filter.trackId },
      );
    }

    if (filter.testTypeId !== undefined) {
      qb.andWhere('b.test_type_id = :testTypeId', { testTypeId: filter.testTypeId });
    }

    if (filter.from !== undefined) {
      qb.andWhere('r.recorded_at >= :from', { from: filter.from });
    }

    if (filter.to !== undefined) {
      qb.andWhere('r.recorded_at <= :to', { to: filter.to });
    }

    qb.orderBy('r.recorded_at', 'DESC')
      .addOrderBy('r.round_number', 'DESC')
      .addOrderBy('r.id', 'DESC')
      .skip(page.offset)
      .take(page.limit);

    const [rows, total] = await qb.getManyAndCount();
    return {
      items: rows.map((row) => TimeTrialRoundMapper.toDomain(row)),
      total,
    };
  }

  async save(round: TimeTrialRound): Promise<void> {
    await this.tem
      .getManager()
      .insert(TimeTrialRoundOrmEntity, TimeTrialRoundMapper.toOrm(round));
  }

  async updateValidationState(round: TimeTrialRound): Promise<void> {
    await this.tem.getManager().update(
      TimeTrialRoundOrmEntity,
      { id: round.id },
      {
        isValid: round.isValid,
        invalidationReason: round.invalidationReason,
      },
    );
  }
}
