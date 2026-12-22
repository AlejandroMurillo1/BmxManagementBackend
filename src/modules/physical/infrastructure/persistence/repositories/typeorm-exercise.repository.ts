import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { Exercise } from '../../../domain/entities/exercise.entity';
import type { ExerciseRepository } from '../../../domain/repositories/exercise.repository.interface';
import { ExerciseOrmEntity } from '../entities/exercise.orm-entity';
import { ExerciseMapper } from '../mappers/exercise.mapper';

@Injectable()
export class TypeOrmExerciseRepository implements ExerciseRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<Exercise | null> {
    const orm = await this.tem
      .getManager()
      .findOne(ExerciseOrmEntity, { where: { id } });
    return orm ? ExerciseMapper.toDomain(orm) : null;
  }

  async findByIds(ids: readonly string[]): Promise<Exercise[]> {
    if (ids.length === 0) {
      return [];
    }
    const rows = await this.tem
      .getManager()
      .find(ExerciseOrmEntity, { where: { id: In([...ids]) } });
    return rows.map((row) => ExerciseMapper.toDomain(row));
  }

  async existsByNameInScope(
    organizationId: string | null,
    name: string,
  ): Promise<boolean> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(ExerciseOrmEntity, 'ex')
      .where('lower(btrim(ex.name)) = lower(btrim(:name))', { name });

    if (organizationId === null) {
      qb.andWhere('ex.organization_id IS NULL');
    } else {
      qb.andWhere('ex.organization_id = :organizationId', { organizationId });
    }

    const count = await qb.getCount();
    return count > 0;
  }

  async listAvailableForOrganization(organizationId: string | null): Promise<Exercise[]> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(ExerciseOrmEntity, 'ex')
      .orderBy('ex.is_system_default', 'DESC')
      .addOrderBy('ex.name', 'ASC');

    if (organizationId === null) {
      qb.where('ex.organization_id IS NULL');
    } else {
      qb.where('ex.organization_id IS NULL OR ex.organization_id = :organizationId', {
        organizationId,
      });
    }

    const rows = await qb.getMany();
    return rows.map((row) => ExerciseMapper.toDomain(row));
  }

  async save(exercise: Exercise): Promise<void> {
    await this.tem
      .getManager()
      .save(ExerciseOrmEntity, ExerciseMapper.toOrm(exercise));
  }
}
