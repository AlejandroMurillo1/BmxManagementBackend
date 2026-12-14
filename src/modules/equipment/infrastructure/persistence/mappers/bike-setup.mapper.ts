import { BikeSetup } from '../../../domain/entities/bike-setup.entity';
import { BikeSetupOrmEntity } from '../entities/bike-setup.orm-entity';

export class BikeSetupMapper {
  static toDomain(orm: BikeSetupOrmEntity): BikeSetup {
    return BikeSetup.restore({
      id: orm.id,
      athleteId: orm.athleteId,
      name: orm.name,
      wheelClass: orm.wheelClass,
      frame: orm.frame ?? null,
      frameSize: orm.frameSize ?? null,
      handlebar: orm.handlebar ?? null,
      handlebarRiseIn: orm.handlebarRiseIn ?? null,
      crankLengthMm: orm.crankLengthMm,
      chainringTeeth: orm.chainringTeeth,
      rearCogTeeth: orm.rearCogTeeth,
      rearTireId: orm.rearTireId,
      frontTireId: orm.frontTireId ?? null,
      defaultPsiFront: orm.defaultPsiFront ?? null,
      defaultPsiRear: orm.defaultPsiRear ?? null,
      isPrimary: orm.isPrimary,
      isActive: orm.isActive,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
    });
  }

  static toOrm(domain: BikeSetup): BikeSetupOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new BikeSetupOrmEntity();
    orm.id = snap.id;
    orm.athleteId = snap.athleteId;
    orm.name = snap.name;
    orm.wheelClass = snap.wheelClass;
    orm.frame = snap.frame;
    orm.frameSize = snap.frameSize;
    orm.handlebar = snap.handlebar;
    orm.handlebarRiseIn = snap.handlebarRiseIn;
    orm.crankLengthMm = snap.crankLengthMm;
    orm.chainringTeeth = snap.chainringTeeth;
    orm.rearCogTeeth = snap.rearCogTeeth;
    orm.rearTireId = snap.rearTireId;
    orm.frontTireId = snap.frontTireId;
    orm.defaultPsiFront = snap.defaultPsiFront;
    orm.defaultPsiRear = snap.defaultPsiRear;
    orm.isPrimary = snap.isPrimary;
    orm.isActive = snap.isActive;
    orm.createdAt = snap.createdAt;
    orm.updatedAt = snap.updatedAt;
    return orm;
  }
}
