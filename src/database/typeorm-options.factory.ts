import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { AppConfigService } from '../config/app-config.service';

export function buildTypeOrmOptions(config: AppConfigService): TypeOrmModuleOptions {
  const db = config.database;
  return {
    type: 'postgres',
    host: db.host,
    port: db.port,
    username: db.username,
    password: db.password,
    database: db.database,
    synchronize: false,
    migrationsRun: false,
    autoLoadEntities: true,
    migrationsTableName: 'typeorm_migrations',
    logging: db.logging ? ['query', 'error'] : ['error'],
  };
}
