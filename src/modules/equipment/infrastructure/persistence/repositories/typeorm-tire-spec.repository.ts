import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { TireSpec } from '../../../domain/entities/tire-spec.entity';
import type {
  ListTireSpecsFilter,
  TireSpecRepository,
} from '../../../domain/repositories/tire-spec.repository.interface';
import { TireSpecOrmEntity } from '../entities/tire-spec.orm-entity';
import { TireSpecMapper } from '../mappers/tire-spec.mapper';

@Injectable()
export class TypeOrmTireSpecRepository implements TireSpecRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<TireSpec | null> {
    const orm = await this.tem
      .getManager()
      .findOne(TireSpecOrmEntity, { where: { id } });
    return orm ? TireSpecMapper.toDomain(orm) : null;
  }

  async findByIds(ids: readonly string[]): Promise<TireSpec[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await this.tem.getManager().find(TireSpecOrmEntity, {
      where: { id: In([...ids]) },
      order: { brand: 'ASC', model: 'ASC', sizeLabel: 'ASC' },
    });
    return rows.map((row) => TireSpecMapper.toDomain(row));
  }

  async list(filter?: ListTireSpecsFilter): Promise<TireSpec[]> {
    const where = filter?.sizeLabel ? { sizeLabel: filter.sizeLabel } : undefined;
    const rows = await this.tem.getManager().find(TireSpecOrmEntity, {
      where,
      order: { brand: 'ASC', model: 'ASC', sizeLabel: 'ASC' },
    });
    return rows.map((row) => TireSpecMapper.toDomain(row));
  }
}
