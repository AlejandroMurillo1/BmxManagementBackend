import type { MigrationInterface } from 'typeorm';
import { CreateSchemas1765000000000 } from './1765000000000-CreateSchemas';
import { CreateIamTables1765000100000 } from './1765000100000-CreateIamTables';

export const ALL_MIGRATIONS: Array<new () => MigrationInterface> = [
  CreateSchemas1765000000000,
  CreateIamTables1765000100000,
];
