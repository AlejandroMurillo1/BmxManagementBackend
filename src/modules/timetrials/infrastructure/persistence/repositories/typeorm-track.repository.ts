import { Injectable } from '@nestjs/common';
import { TransactionalEntityManager } from '../../../../../shared/infrastructure/typeorm/transactional-entity-manager';
import type { Track } from '../../../domain/entities/track.entity';
import type {
  ListTracksFilter,
  TrackRepository,
} from '../../../domain/repositories/track.repository.interface';
import { TrackOrmEntity } from '../entities/track.orm-entity';
import { TrackMapper } from '../mappers/track.mapper';

@Injectable()
export class TypeOrmTrackRepository implements TrackRepository {
  constructor(private readonly tem: TransactionalEntityManager) {}

  async findById(id: string): Promise<Track | null> {
    const orm = await this.tem
      .getManager()
      .findOne(TrackOrmEntity, { where: { id } });
    return orm ? TrackMapper.toDomain(orm) : null;
  }

  async existsByNameAndCity(name: string, city: string): Promise<boolean> {
    const count = await this.tem
      .getManager()
      .createQueryBuilder(TrackOrmEntity, 't')
      .where('lower(btrim(t.name)) = lower(btrim(:name))', { name })
      .andWhere('lower(btrim(t.city)) = lower(btrim(:city))', { city })
      .getCount();
    return count > 0;
  }

  async list(filter?: ListTracksFilter): Promise<Track[]> {
    const qb = this.tem
      .getManager()
      .createQueryBuilder(TrackOrmEntity, 't')
      .orderBy('t.is_verified', 'DESC')
      .addOrderBy('t.city', 'ASC')
      .addOrderBy('t.name', 'ASC');

    if (filter?.verifiedOnly === true) {
      qb.andWhere('t.is_verified = true');
    }

    if (filter?.city !== undefined && filter.city.trim().length > 0) {
      qb.andWhere('lower(btrim(t.city)) = lower(btrim(:city))', {
        city: filter.city,
      });
    }

    const rows = await qb.getMany();
    return rows.map((row) => TrackMapper.toDomain(row));
  }

  async save(track: Track): Promise<void> {
    await this.tem.getManager().save(TrackOrmEntity, TrackMapper.toOrm(track));
  }
}
