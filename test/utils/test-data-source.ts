import { DataSource } from 'typeorm';
import { parseEnv } from '../../src/config/env.schema';
import { ALL_MIGRATIONS } from '../../src/database/migrations';
import { EQUIPMENT_ORM_ENTITIES } from '../../src/modules/equipment/infrastructure/persistence/entities';
import { IAM_ORM_ENTITIES } from '../../src/modules/iam/infrastructure/persistence/entities';
import { PHYSICAL_ORM_ENTITIES } from '../../src/modules/physical/infrastructure/persistence/entities';
import { TIMETRIALS_ORM_ENTITIES } from '../../src/modules/timetrials/infrastructure/persistence/entities';
import { TRAINING_ORM_ENTITIES } from '../../src/modules/training/infrastructure/persistence/entities';

export function createTestDataSource(): DataSource {
  const env = parseEnv(process.env);
  return new DataSource({
    type: 'postgres',
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
    entities: [
      ...IAM_ORM_ENTITIES,
      ...EQUIPMENT_ORM_ENTITIES,
      ...TRAINING_ORM_ENTITIES,
      ...TIMETRIALS_ORM_ENTITIES,
      ...PHYSICAL_ORM_ENTITIES,
    ],
    migrations: ALL_MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    synchronize: false,
    logging: false,
  });
}
