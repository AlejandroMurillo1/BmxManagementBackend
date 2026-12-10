import * as fs from 'node:fs';
import * as path from 'node:path';
import { DataSource } from 'typeorm';
import { parseEnv } from '../config/env.schema';
import { ALL_MIGRATIONS } from './migrations';

const envFilename = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
const envPath = path.resolve(process.cwd(), envFilename);

if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const env = parseEnv(process.env);

export default new DataSource({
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
  logging: env.DATABASE_LOGGING ? ['query', 'error'] : ['error'],
});
