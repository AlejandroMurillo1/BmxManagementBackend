import type { MigrationInterface } from 'typeorm';
import { CreateSchemas1765000000000 } from './1765000000000-CreateSchemas';
import { CreateIamTables1765000100000 } from './1765000100000-CreateIamTables';
import { AddInvitationInboxSupport1765000150000 } from './1765000150000-AddInvitationInboxSupport';
import { CreateEquipmentTables1765000200000 } from './1765000200000-CreateEquipmentTables';
import { SeedTireSpecs1765000200100 } from './1765000200100-SeedTireSpecs';
import { CreateTrainingTables1765000300000 } from './1765000300000-CreateTrainingTables';
import { CreateTimeTrialsTables1765000400000 } from './1765000400000-CreateTimeTrialsTables';
import { AddTrainingSessionTrackFk1765000400100 } from './1765000400100-AddTrainingSessionTrackFk';
import { SeedTracksAndTestTypes1765000400200 } from './1765000400200-SeedTracksAndTestTypes';
import { CreatePhysicalTables1765000500000 } from './1765000500000-CreatePhysicalTables';
import { SeedExercises1765000500100 } from './1765000500100-SeedExercises';

export const ALL_MIGRATIONS: Array<new () => MigrationInterface> = [
  CreateSchemas1765000000000,
  CreateIamTables1765000100000,
  AddInvitationInboxSupport1765000150000,
  CreateEquipmentTables1765000200000,
  SeedTireSpecs1765000200100,
  CreateTrainingTables1765000300000,
  CreateTimeTrialsTables1765000400000,
  AddTrainingSessionTrackFk1765000400100,
  SeedTracksAndTestTypes1765000400200,
  CreatePhysicalTables1765000500000,
  SeedExercises1765000500100,
];
