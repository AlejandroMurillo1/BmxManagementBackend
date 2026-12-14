import { WheelClass } from '../../../domain/enums/wheel-class.enum';
import { aBikeSetup } from '../../../testing/equipment.fixtures';
import { BikeSetupOrmEntity } from '../entities/bike-setup.orm-entity';
import { BikeSetupMapper } from './bike-setup.mapper';

describe('BikeSetupMapper', () => {
  it('[EQ-MAP-02] should round-trip complete BikeSetup <-> BikeSetupOrmEntity with exact decimals', () => {
    const domain = aBikeSetup({
      wheelClass: WheelClass.CLASS_20,
      handlebarRiseIn: 8.25,
      crankLengthMm: 172.5,
      defaultPsiFront: 82.5,
      defaultPsiRear: 88.75,
    });

    const orm = BikeSetupMapper.toOrm(domain);
    expect(orm).toBeInstanceOf(BikeSetupOrmEntity);
    expect(orm.crankLengthMm).toBe(172.5);
    expect(orm.handlebarRiseIn).toBe(8.25);

    const restored = BikeSetupMapper.toDomain(orm);
    expect(restored.toSnapshot()).toEqual(domain.toSnapshot());
  });

  it('[EQ-MAP-03] should preserve null optional fields on round-trip', () => {
    const domain = aBikeSetup({
      frame: null,
      frameSize: null,
      handlebar: null,
      handlebarRiseIn: null,
      frontTireId: null,
      defaultPsiFront: null,
      defaultPsiRear: null,
      isPrimary: false,
    });

    const orm = BikeSetupMapper.toOrm(domain);
    expect(orm.frame).toBeNull();
    expect(orm.frameSize).toBeNull();
    expect(orm.handlebar).toBeNull();
    expect(orm.handlebarRiseIn).toBeNull();
    expect(orm.frontTireId).toBeNull();
    expect(orm.defaultPsiFront).toBeNull();
    expect(orm.defaultPsiRear).toBeNull();

    const restored = BikeSetupMapper.toDomain(orm);
    expect(restored.toSnapshot()).toEqual(domain.toSnapshot());
  });
});
