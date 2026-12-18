import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { TestType } from '../../../domain/entities/test-type.entity';
import type { TestTypeRepository } from '../../../domain/repositories/test-type.repository.interface';
import { TestTypeOrmEntity } from '../entities/test-type.orm-entity';
import { TestTypeMapper } from '../mappers/test-type.mapper';

@Injectable()
export class TypeOrmTestTypeRepository implements TestTypeRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<TestType | null> {
    const orm = await this.tem
      .getManager()
      .findOne(TestTypeOrmEntity, { where: { id } });
    return orm ? TestTypeMapper.toDomain(orm) : null;
  }

  async existsByNameInScope(
    organizationId: string | null,
    name: string,
  ): Promise<boolean> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(TestTypeOrmEntity, 'tt')
      .where('lower(btrim(tt.name)) = lower(btrim(:name))', { name });

    if (organizationId === null) {
      qb.andWhere('tt.organization_id IS NULL');
    } else {
      qb.andWhere('tt.organization_id = :organizationId', { organizationId });
    }

    const count = await qb.getCount();
    return count > 0;
  }

  async listAvailableForOrganization(organizationId: string | null): Promise<TestType[]> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(TestTypeOrmEntity, 'tt')
      .orderBy('tt.is_system_default', 'DESC')
      .addOrderBy('tt.name', 'ASC');

    if (organizationId === null) {
      qb.where('tt.organization_id IS NULL');
    } else {
      qb.where('tt.organization_id IS NULL OR tt.organization_id = :organizationId', {
        organizationId,
      });
    }

    const rows = await qb.getMany();
    return rows.map((row) => TestTypeMapper.toDomain(row));
  }

  async save(testType: TestType): Promise<void> {
    await this.tem
      .getManager()
      .save(TestTypeOrmEntity, TestTypeMapper.toOrm(testType));
  }
}
