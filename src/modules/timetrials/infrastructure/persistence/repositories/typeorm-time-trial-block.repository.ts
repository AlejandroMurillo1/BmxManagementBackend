import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { TimeTrialBlock } from '../../../domain/entities/time-trial-block.entity';
import type { TimeTrialBlockRepository } from '../../../domain/repositories/time-trial-block.repository.interface';
import { TimeTrialBlockOrmEntity } from '../entities/time-trial-block.orm-entity';
import { TimeTrialBlockMapper } from '../mappers/time-trial-block.mapper';

@Injectable()
export class TypeOrmTimeTrialBlockRepository implements TimeTrialBlockRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<TimeTrialBlock | null> {
    const orm = await this.tem
      .getManager()
      .findOne(TimeTrialBlockOrmEntity, { where: { id } });
    return orm ? TimeTrialBlockMapper.toDomain(orm) : null;
  }

  async findByIds(ids: readonly string[]): Promise<TimeTrialBlock[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await this.tem.getManager().find(TimeTrialBlockOrmEntity, {
      where: { id: In([...ids]) },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return rows.map((row) => TimeTrialBlockMapper.toDomain(row));
  }

  async listBySession(sessionId: string): Promise<TimeTrialBlock[]> {
    const rows = await this.tem.getManager().find(TimeTrialBlockOrmEntity, {
      where: { sessionId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return rows.map((row) => TimeTrialBlockMapper.toDomain(row));
  }

  async save(block: TimeTrialBlock): Promise<void> {
    await this.tem
      .getManager()
      .save(TimeTrialBlockOrmEntity, TimeTrialBlockMapper.toOrm(block));
  }
}
