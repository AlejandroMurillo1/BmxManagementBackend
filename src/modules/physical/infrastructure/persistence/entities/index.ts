import { BodyMeasurementOrmEntity } from './body-measurement.orm-entity';
import { ExerciseOrmEntity } from './exercise.orm-entity';
import { OneRmRecordOrmEntity } from './one-rm-record.orm-entity';

export { BodyMeasurementOrmEntity, ExerciseOrmEntity, OneRmRecordOrmEntity };

export const PHYSICAL_ORM_ENTITIES = [
  ExerciseOrmEntity,
  OneRmRecordOrmEntity,
  BodyMeasurementOrmEntity,
] as const;
