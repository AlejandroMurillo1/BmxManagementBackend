import { Injectable } from '@nestjs/common';
import { In, type SelectQueryBuilder } from 'typeorm';
import { Visibility } from '../../../../../shared/domain/visibility.enum';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { TrainingSession } from '../../../domain/entities/training-session.entity';
import type {
  ListTrainingSessionsFilter,
  OrgSessionListViewer,
  PaginationPage,
  TrainingSessionRepository,
} from '../../../domain/repositories/training-session.repository.interface';
import { TrainingSessionOrmEntity } from '../entities/training-session.orm-entity';
import { TrainingSessionMapper } from '../mappers/training-session.mapper';

@Injectable()
export class TypeOrmTrainingSessionRepository implements TrainingSessionRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<TrainingSession | null> {
    const orm = await this.tem
      .getManager()
      .findOne(TrainingSessionOrmEntity, { where: { id } });
    return orm ? TrainingSessionMapper.toDomain(orm) : null;
  }

  async findByIds(ids: readonly string[]): Promise<TrainingSession[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await this.tem.getManager().find(TrainingSessionOrmEntity, {
      where: { id: In([...ids]) },
      order: { scheduledAt: 'DESC', id: 'DESC' },
    });
    return rows.map((row) => TrainingSessionMapper.toDomain(row));
  }

  async listForOrganization(
    organizationId: string,
    filter: ListTrainingSessionsFilter,
    page: PaginationPage,
    viewer: OrgSessionListViewer,
  ): Promise<{ items: TrainingSession[]; total: number }> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(TrainingSessionOrmEntity, 's')
      .where('s.organizationId = :organizationId', { organizationId });

    if (!viewer.isStaff) {
      if (viewer.athleteProfileId !== null) {
        qb.andWhere(
          `(s.visibility = :orgVisibility OR EXISTS (
            SELECT 1 FROM training.session_attendances sa
            WHERE sa.session_id = s.id AND sa.athlete_id = :athleteProfileId
          ))`,
          {
            orgVisibility: Visibility.ORGANIZATION,
            athleteProfileId: viewer.athleteProfileId,
          },
        );
      } else {
        qb.andWhere('s.visibility = :orgVisibility', {
          orgVisibility: Visibility.ORGANIZATION,
        });
      }
    }

    this.applyFilterAndPagination(qb, filter, page);
    const [rows, total] = await qb.getManyAndCount();

    return {
      items: rows.map((row) => TrainingSessionMapper.toDomain(row)),
      total,
    };
  }

  async listForUser(
    userId: string,
    athleteProfileId: string | null,
    filter: ListTrainingSessionsFilter,
    page: PaginationPage,
  ): Promise<{ items: TrainingSession[]; total: number }> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(TrainingSessionOrmEntity, 's');

    if (athleteProfileId !== null) {
      qb.where(
        `((s.organizationId IS NULL AND s.createdBy = :userId) OR EXISTS (
          SELECT 1 FROM training.session_attendances sa
          WHERE sa.session_id = s.id AND sa.athlete_id = :athleteProfileId
        ))`,
        { userId, athleteProfileId },
      );
    } else {
      qb.where('s.organizationId IS NULL AND s.createdBy = :userId', { userId });
    }

    this.applyFilterAndPagination(qb, filter, page);
    const [rows, total] = await qb.getManyAndCount();

    return {
      items: rows.map((row) => TrainingSessionMapper.toDomain(row)),
      total,
    };
  }

  async save(session: TrainingSession): Promise<void> {
    await this.tem
      .getManager()
      .save(TrainingSessionOrmEntity, TrainingSessionMapper.toOrm(session));
  }

  private applyFilterAndPagination(
    qb: SelectQueryBuilder<TrainingSessionOrmEntity>,
    filter: ListTrainingSessionsFilter,
    page: PaginationPage,
  ): void {
    if (filter.from !== undefined) {
      qb.andWhere('s.scheduledAt >= :from', { from: filter.from });
    }
    if (filter.to !== undefined) {
      qb.andWhere('s.scheduledAt <= :to', { to: filter.to });
    }
    if (filter.status !== undefined) {
      qb.andWhere('s.status = :status', { status: filter.status });
    }

    qb.orderBy('s.scheduledAt', 'DESC')
      .addOrderBy('s.id', 'DESC')
      .take(page.limit)
      .skip(page.offset);
  }
}
