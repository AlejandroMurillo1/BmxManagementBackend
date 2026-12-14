import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { BikeSetup } from '../../../domain/entities/bike-setup.entity';
import type { BikeSetupRepository } from '../../../domain/repositories/bike-setup.repository.interface';
import { BikeSetupOrmEntity } from '../entities/bike-setup.orm-entity';
import { BikeSetupMapper } from '../mappers/bike-setup.mapper';

@Injectable()
export class TypeOrmBikeSetupRepository implements BikeSetupRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<BikeSetup | null> {
    const orm = await this.tem
      .getManager()
      .findOne(BikeSetupOrmEntity, { where: { id } });
    return orm ? BikeSetupMapper.toDomain(orm) : null;
  }

  async listByAthlete(athleteId: string, includeArchived: boolean): Promise<BikeSetup[]> {
    const where = includeArchived ? { athleteId } : { athleteId, isActive: true };
    const rows = await this.tem.getManager().find(BikeSetupOrmEntity, {
      where,
      order: { isPrimary: 'DESC', createdAt: 'DESC', id: 'ASC' },
    });
    return rows.map((row) => BikeSetupMapper.toDomain(row));
  }

  async findPrimaryByAthlete(athleteId: string): Promise<BikeSetup | null> {
    const orm = await this.tem.getManager().findOne(BikeSetupOrmEntity, {
      where: { athleteId, isPrimary: true, isActive: true },
    });
    return orm ? BikeSetupMapper.toDomain(orm) : null;
  }

  async countActiveByAthlete(athleteId: string): Promise<number> {
    return this.tem.getManager().count(BikeSetupOrmEntity, {
      where: { athleteId, isActive: true },
    });
  }

  async clearPrimaryForAthlete(athleteId: string): Promise<void> {
    await this.tem
      .getManager()
      .query(
        'UPDATE equipment.bike_setups SET is_primary = false, updated_at = now() WHERE athlete_id = $1 AND is_primary = true',
        [athleteId],
      );
  }

  async save(bike: BikeSetup): Promise<void> {
    await this.tem
      .getManager()
      .save(BikeSetupOrmEntity, BikeSetupMapper.toOrm(bike));
  }
}
