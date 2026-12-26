import { SessionAttendanceOrmEntity } from './session-attendance.orm-entity';
import { TrainingCycleOrmEntity } from './training-cycle.orm-entity';
import { TrainingSessionOrmEntity } from './training-session.orm-entity';

export { SessionAttendanceOrmEntity, TrainingCycleOrmEntity, TrainingSessionOrmEntity };

export const TRAINING_ORM_ENTITIES = [
  TrainingCycleOrmEntity,
  TrainingSessionOrmEntity,
  SessionAttendanceOrmEntity,
];
