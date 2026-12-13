import type { MigrationInterface } from 'typeorm';
import { CreateSchemas1765000000000 } from './1765000000000-CreateSchemas';
import { CreateIamTables1765000100000 } from './1765000100000-CreateIamTables';
import { AddInvitationInboxSupport1765000150000 } from './1765000150000-AddInvitationInboxSupport';

export const ALL_MIGRATIONS: Array<new () => MigrationInterface> = [
  CreateSchemas1765000000000,
  CreateIamTables1765000100000,
  AddInvitationInboxSupport1765000150000,
];
