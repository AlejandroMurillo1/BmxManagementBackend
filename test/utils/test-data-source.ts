import { DataSource } from 'typeorm';
import { parseEnv } from '../../src/config/env.schema';
import { ALL_MIGRATIONS } from '../../src/database/migrations';

export function createTestDataSource(): DataSource {
  const env = parseEnv(process.env);
  return new DataSource({
    type: 'postgres',
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
    entities: [],
    migrations: ALL_MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    synchronize: false,
    logging: false,
  });
}
