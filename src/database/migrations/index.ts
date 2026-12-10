import type { MigrationInterface } from 'typeorm';
import { CreateSchemas1765000000000 } from './1765000000000-CreateSchemas';

export const ALL_MIGRATIONS: Array<new () => MigrationInterface> = [CreateSchemas1765000000000];
