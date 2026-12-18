import { TestType } from '../../../domain/entities/test-type.entity';
import { TestTypeOrmEntity } from '../entities/test-type.orm-entity';

export const TestTypeMapper = {
  toDomain(orm: TestTypeOrmEntity): TestType {
    return TestType.restore({
      id: orm.id,
      organizationId: orm.organizationId,
      name: orm.name,
      category: orm.category,
      distanceMeters: orm.distanceMeters,
      isSystemDefault: orm.isSystemDefault,
    });
  },

  toOrm(domain: TestType): TestTypeOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new TestTypeOrmEntity();
    orm.id = snap.id;
    orm.organizationId = snap.organizationId;
    orm.name = snap.name;
    orm.category = snap.category;
    orm.distanceMeters = snap.distanceMeters;
    orm.isSystemDefault = snap.isSystemDefault;
    return orm;
  },
} as const;
