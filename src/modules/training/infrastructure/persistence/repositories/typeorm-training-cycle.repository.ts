import { Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { TrainingCycle } from '../../../domain/entities/training-cycle.entity';
import type { TrainingCycleRepository } from '../../../domain/repositories/training-cycle.repository.interface';
import { TrainingCycleOrmEntity } from '../entities/training-cycle.orm-entity';
import { TrainingCycleMapper } from '../mappers/training-cycle.mapper';

@Injectable()
export class TypeOrmTrainingCycleRepository implements TrainingCycleRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<TrainingCycle | null> {
    const orm = await this.tem
      .getManager()
      .findOne(TrainingCycleOrmEntity, { where: { id } });
    return orm ? TrainingCycleMapper.toDomain(orm) : null;
  }

  async listByOrganization(organizationId: string): Promise<TrainingCycle[]> {
    const rows = await this.tem.getManager().find(TrainingCycleOrmEntity, {
      where: { organizationId },
      order: { startDate: 'DESC', createdAt: 'DESC', id: 'DESC' },
    });
    return rows.map((row) => TrainingCycleMapper.toDomain(row));
  }

  async listPersonal(userId: string): Promise<TrainingCycle[]> {
    const rows = await this.tem.getManager().find(TrainingCycleOrmEntity, {
      where: { organizationId: IsNull(), createdBy: userId },
      order: { startDate: 'DESC', createdAt: 'DESC', id: 'DESC' },
    });
    return rows.map((row) => TrainingCycleMapper.toDomain(row));
  }

  async save(cycle: TrainingCycle): Promise<void> {
    await this.tem
      .getManager()
      .save(TrainingCycleOrmEntity, TrainingCycleMapper.toOrm(cycle));
  }
}
