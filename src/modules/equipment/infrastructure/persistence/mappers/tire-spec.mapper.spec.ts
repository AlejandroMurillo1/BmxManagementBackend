import { aTireSpec } from '../../../testing/equipment.fixtures';
import { TireSpecOrmEntity } from '../entities/tire-spec.orm-entity';
import { TireSpecMapper } from './tire-spec.mapper';

describe('TireSpecMapper', () => {
  it('[EQ-MAP-01] should round-trip TireSpec <-> TireSpecOrmEntity preserving numeric numbers and flags', () => {
    const domain = aTireSpec({
      id: '10000000-0000-4000-8000-000000000006',
      brand: 'Maxxis',
      model: 'Torch',
      sizeLabel: '20 x 1.75',
      effectiveCircumferenceMm: 1554.77,
      effectiveDiameterIn: 19.48,
      isSystemDefault: true,
    });

    const orm = TireSpecMapper.toOrm(domain);
    expect(orm).toBeInstanceOf(TireSpecOrmEntity);
    expect(orm.effectiveCircumferenceMm).toBe(1554.77);
    expect(orm.effectiveDiameterIn).toBe(19.48);

    const restored = TireSpecMapper.toDomain(orm);
    expect(restored.toSnapshot()).toEqual(domain.toSnapshot());
    expect(typeof restored.effectiveCircumferenceMm).toBe('number');
    expect(typeof restored.effectiveDiameterIn).toBe('number');
  });
});
