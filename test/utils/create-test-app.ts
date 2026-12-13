import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap/configure-app';

export interface TestAppContext {
  app: INestApplication;
  moduleRef: TestingModule;
}

export async function createTestApp(): Promise<TestAppContext> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  try {
    await configureApp(app);
    await app.init();
    return { app, moduleRef };
  } catch (error) {
    await moduleRef.close();
    throw error;
  }
}
