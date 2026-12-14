import { WheelClass } from '../enums/wheel-class.enum';
import { TireSpec } from './tire-spec.entity';

describe('TireSpec entity', () => {
  const valid20Props = {
    id: '10000000-0000-4000-8000-000000000006',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
    isSystemDefault: true,
  };

  const valid24Props = {
    id: '10000000-0000-4000-8000-000000000008',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '24 x 1.75',
    effectiveCircumferenceMm: 1872.08,
    effectiveDiameterIn: 23.46,
    isSystemDefault: true,
  };

  it('[EQ-TIRE-01] should derive wheelSizeInches() = 20 or 24 from sizeLabel and expose getters and frozen TireSnapshot', () => {
    const tire20 = TireSpec.restore(valid20Props);
    const tire24 = TireSpec.restore(valid24Props);

    expect(tire20.id).toBe(valid20Props.id);
    expect(tire20.brand).toBe('Maxxis');
    expect(tire20.model).toBe('Torch');
    expect(tire20.sizeLabel).toBe('20 x 1.75');
    expect(tire20.effectiveCircumferenceMm).toBe(1554.77);
    expect(tire20.effectiveDiameterIn).toBe(19.48);
    expect(tire20.isSystemDefault).toBe(true);
    expect(tire20.wheelSizeInches()).toBe(20);
    expect(tire24.wheelSizeInches()).toBe(24);
    expect(tire20.toSnapshot()).toEqual(valid20Props);

    const snap = tire20.toTireSnapshot();
    expect(Object.isFrozen(snap)).toBe(true);
    expect(snap).toEqual({
      id: valid20Props.id,
      brand: 'Maxxis',
      model: 'Torch',
      sizeLabel: '20 x 1.75',
      effectiveCircumferenceMm: 1554.77,
      effectiveDiameterIn: 19.48,
    });
  });

  it('[EQ-TIRE-02] should check wheel class compatibility accurately via isCompatibleWith', () => {
    const tire20 = TireSpec.restore(valid20Props);
    const tire24 = TireSpec.restore(valid24Props);

    expect(tire20.isCompatibleWith(WheelClass.CLASS_20)).toBe(true);
    expect(tire20.isCompatibleWith(WheelClass.CRUISER_24)).toBe(false);
    expect(tire24.isCompatibleWith(WheelClass.CRUISER_24)).toBe(true);
    expect(tire24.isCompatibleWith(WheelClass.CLASS_20)).toBe(false);
  });

  it('[EQ-TIRE-03] should defensively reject unsupported sizeLabel, blank brand/model or non-positive dimensions with INVALID_BIKE_SETUP', () => {
    expect(() => TireSpec.restore({ ...valid20Props, sizeLabel: '26 x 2.10' })).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'sizeLabel' },
      }),
    );

    expect(() => TireSpec.restore({ ...valid20Props, brand: '   ' })).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'brand' },
      }),
    );

    expect(() => TireSpec.restore({ ...valid20Props, model: '' })).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'model' },
      }),
    );

    expect(() =>
      TireSpec.restore({ ...valid20Props, effectiveCircumferenceMm: 0 }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'effectiveCircumferenceMm' },
      }),
    );

    expect(() =>
      TireSpec.restore({ ...valid20Props, effectiveDiameterIn: -19.48 }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_BIKE_SETUP',
        details: { field: 'effectiveDiameterIn' },
      }),
    );
  });
});
