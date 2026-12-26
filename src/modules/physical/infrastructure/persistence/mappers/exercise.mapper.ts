import { Exercise } from '../../../domain/entities/exercise.entity';
import { ExerciseOrmEntity } from '../entities/exercise.orm-entity';

export class ExerciseMapper {
  static toDomain(orm: ExerciseOrmEntity): Exercise {
    return Exercise.restore({
      id: orm.id,
      organizationId: orm.organizationId ?? null,
      name: orm.name,
      category: orm.category,
      isSystemDefault: orm.isSystemDefault,
    });
  }

  static toOrm(domain: Exercise): ExerciseOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new ExerciseOrmEntity();
    orm.id = snap.id;
    orm.organizationId = snap.organizationId;
    orm.name = snap.name;
    orm.category = snap.category;
    orm.isSystemDefault = snap.isSystemDefault;
    return orm;
  }
}
