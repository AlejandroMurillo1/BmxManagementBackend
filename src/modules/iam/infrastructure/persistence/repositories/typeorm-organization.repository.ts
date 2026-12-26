import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { Organization } from '../../../domain/entities/organization.entity';
import type { OrganizationRepository } from '../../../domain/repositories/organization.repository.interface';
import { OrganizationOrmEntity } from '../entities/organization.orm-entity';
import { OrganizationMapper } from '../mappers/organization.mapper';

@Injectable()
export class TypeOrmOrganizationRepository implements OrganizationRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<Organization | null> {
    const orm = await this.tem
      .getManager()
      .findOne(OrganizationOrmEntity, { where: { id } });
    return orm ? OrganizationMapper.toDomain(orm) : null;
  }

  async save(organization: Organization): Promise<void> {
    await this.tem
      .getManager()
      .save(OrganizationOrmEntity, OrganizationMapper.toOrm(organization));
  }
}
