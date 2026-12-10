import { AthleteProfile } from '../../../domain/entities/athlete-profile.entity';
import { AthleteProfileOrmEntity } from '../entities/athlete-profile.orm-entity';

export class AthleteProfileMapper {
  static toDomain(orm: AthleteProfileOrmEntity): AthleteProfile {
    return AthleteProfile.restore({
      id: orm.id,
      userId: orm.userId,
      birthDate: orm.birthDate ?? null,
      gender: orm.gender ?? null,
      category: orm.category ?? null,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: AthleteProfile): AthleteProfileOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new AthleteProfileOrmEntity();
    orm.id = snap.id;
    orm.userId = snap.userId;
    orm.birthDate = snap.birthDate;
    orm.gender = snap.gender;
    orm.category = snap.category;
    orm.createdAt = snap.createdAt;
    orm.updatedAt = snap.updatedAt;
    return orm;
  }
}
