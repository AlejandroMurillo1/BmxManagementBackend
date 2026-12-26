import { TireSpec } from '../../../domain/entities/tire-spec.entity';
import { TireSpecOrmEntity } from '../entities/tire-spec.orm-entity';

export class TireSpecMapper {
  static toDomain(orm: TireSpecOrmEntity): TireSpec {
    return TireSpec.restore({
      id: orm.id,
      brand: orm.brand,
      model: orm.model,
      sizeLabel: orm.sizeLabel,
      effectiveCircumferenceMm: orm.effectiveCircumferenceMm,
      effectiveDiameterIn: orm.effectiveDiameterIn,
      isSystemDefault: orm.isSystemDefault,
    });
  }

  static toOrm(domain: TireSpec): TireSpecOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new TireSpecOrmEntity();
    orm.id = snap.id;
    orm.brand = snap.brand;
    orm.model = snap.model;
    orm.sizeLabel = snap.sizeLabel;
    orm.effectiveCircumferenceMm = snap.effectiveCircumferenceMm;
    orm.effectiveDiameterIn = snap.effectiveDiameterIn;
    orm.isSystemDefault = snap.isSystemDefault;
    return orm;
  }
}
