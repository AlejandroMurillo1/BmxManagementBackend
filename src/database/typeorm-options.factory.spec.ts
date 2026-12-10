import type { AppConfigService } from '../config/app-config.service';
import { buildTypeOrmOptions } from './typeorm-options.factory';

function makeAppConfig(logging = false): AppConfigService {
  return {
    database: {
      host: 'localhost',
      port: 5432,
      username: 'bmx_dev',
      password: 'bmx_dev_password',
      database: 'bmx_racing_dev',
      logging,
    },
  } as unknown as AppConfigService;
}

describe('buildTypeOrmOptions', () => {
  it('[SH-TO-01] should build Postgres TypeORM options with synchronize=false, migrationsRun=false and autoLoadEntities=true', () => {
    const opts = buildTypeOrmOptions(makeAppConfig(false));

    expect(opts).toEqual(
      expect.objectContaining({
        type: 'postgres',
        host: 'localhost',
        port: 5432,
        username: 'bmx_dev',
        password: 'bmx_dev_password',
        database: 'bmx_racing_dev',
        synchronize: false,
        migrationsRun: false,
        autoLoadEntities: true,
        migrationsTableName: 'typeorm_migrations',
      }),
    );
  });

  it('[SH-TO-02] should configure logging levels according to DATABASE_LOGGING flag', () => {
    expect(buildTypeOrmOptions(makeAppConfig(true)).logging).toEqual(['query', 'error']);
    expect(buildTypeOrmOptions(makeAppConfig(false)).logging).toEqual(['error']);
  });

  it('[SH-TO-03] should NEVER enable synchronize in any configuration', () => {
    expect(buildTypeOrmOptions(makeAppConfig(true)).synchronize).toBe(false);
    expect(buildTypeOrmOptions(makeAppConfig(false)).synchronize).toBe(false);
  });
});
