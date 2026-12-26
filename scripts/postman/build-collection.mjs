import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildStageP1Folders } from './stages/p1-health-and-iam.mjs';
import { buildStageP2Folder } from './stages/p2-equipment.mjs';
import { buildStageP3Folder } from './stages/p3-training.mjs';
import { buildStageP4Folder } from './stages/p4-timetrials.mjs';
import { buildStageP5Folder } from './stages/p5-physical.mjs';
import { buildStageP6Folder } from './stages/p6-analytics.mjs';

const COLLECTION_VARIABLES = [
  { key: 'runId', value: 'local-init' },
  { key: 'clubPresidentToken', value: '' },
  { key: 'clubPresidentUserId', value: '' },
  { key: 'clubPresidentEmail', value: '' },
  { key: 'clubCoachToken', value: '' },
  { key: 'clubCoachUserId', value: '' },
  { key: 'clubCoachEmail', value: '' },
  { key: 'clubCoachInviteToken', value: '' },
  { key: 'clubCoachMembershipId', value: '' },
  { key: 'auxCoachToken', value: '' },
  { key: 'auxCoachUserId', value: '' },
  { key: 'auxCoachEmail', value: '' },
  { key: 'auxCoachInvitationId', value: '' },
  { key: 'auxCoachMembershipId', value: '' },
  { key: 'selectionCoachToken', value: '' },
  { key: 'selectionCoachUserId', value: '' },
  { key: 'selectionCoachEmail', value: '' },
  { key: 'rivalCoachToken', value: '' },
  { key: 'rivalCoachUserId', value: '' },
  { key: 'rivalCoachEmail', value: '' },
  { key: 'athlete1Token', value: '' },
  { key: 'athlete1UserId', value: '' },
  { key: 'athlete1Email', value: '' },
  { key: 'athlete1ProfileId', value: '' },
  { key: 'athlete2Token', value: '' },
  { key: 'athlete2UserId', value: '' },
  { key: 'athlete2Email', value: '' },
  { key: 'athlete2ProfileId', value: '' },
  { key: 'soloAthleteToken', value: '' },
  { key: 'soloAthleteUserId', value: '' },
  { key: 'soloAthleteEmail', value: '' },
  { key: 'soloAthleteProfileId', value: '' },
  { key: 'guestAthleteToken', value: '' },
  { key: 'guestAthleteUserId', value: '' },
  { key: 'guestAthleteEmail', value: '' },
  { key: 'guestAthleteProfileId', value: '' },
  { key: 'clubAId', value: '' },
  { key: 'selectionId', value: '' },
  { key: 'rivalClubId', value: '' },
  { key: 'athlete1PrimaryBikeId', value: '' },
  { key: 'athlete1SecondaryBikeId', value: '' },
  { key: 'athlete2PrimaryBikeId', value: '' },
  { key: 'soloAthletePrimaryBikeId', value: '' },
  { key: 'cycleStartDate', value: '' },
  { key: 'cycleEndDate', value: '' },
  { key: 'clubSessionScheduledAt', value: '' },
  { key: 'autonomousSessionScheduledAt', value: '' },
  { key: 'clubACycleId', value: '' },
  { key: 'athlete1PersonalCycleId', value: '' },
  { key: 'rivalCycleId', value: '' },
  { key: 'clubASessionId', value: '' },
  { key: 'athlete1PrivateSessionId', value: '' },
  { key: 'soloAthletePrivateSessionId', value: '' },
  { key: 'round1RecordedAt', value: '' },
  { key: 'round2RecordedAt', value: '' },
  { key: 'round3RecordedAt', value: '' },
  { key: 'round4RecordedAt', value: '' },
  { key: 'athlete2Round1RecordedAt', value: '' },
  { key: 'privateRoundRecordedAt', value: '' },
  { key: 'communityTrackId', value: '' },
  { key: 'clubACustomTestTypeId', value: '' },
  { key: 'clubAHoleshotBlockId', value: '' },
  { key: 'athlete1Round1Id', value: '' },
  { key: 'athlete1Round2PrId', value: '' },
  { key: 'athlete1Round3Id', value: '' },
  { key: 'athlete1InvalidatedRound4Id', value: '' },
  { key: 'athlete2Round1Id', value: '' },
  { key: 'athlete1PrivateBlockId', value: '' },
  { key: 'athlete1PrivateRoundId', value: '' },
  { key: 'preWeighInDate', value: '' },
  { key: 'weighInDate', value: '' },
  { key: 'postWeighInDate', value: '' },
  { key: 'futureRecordedDate', value: '' },
  { key: 'clubACustomExerciseId', value: '' },
  { key: 'athlete1BodyMeasurementId', value: '' },
  { key: 'athlete1BackSquatOneRmId', value: '' },
  { key: 'athlete1DeadliftOneRmId', value: '' },
];

const ENVIRONMENT = {
  id: '8a8c1f00-0000-4000-8000-000000000001',
  name: 'Holeshot BMX API — Local Development',
  values: [
    { key: 'baseUrl', value: 'http://localhost:3000', type: 'default', enabled: true },
    { key: 'defaultPassword', value: 'BmxR4cing#2026!', type: 'secret', enabled: true },
    {
      key: 'seededTireTiogaFastrX20x160Id',
      value: '10000000-0000-4000-8000-000000000001',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededTireMaxxisTorch20x175Id',
      value: '10000000-0000-4000-8000-000000000006',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededTrackCaliId',
      value: '20000000-0000-4000-8000-000000000001',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededTrackMedellinId',
      value: '20000000-0000-4000-8000-000000000002',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededTestTypeFullLapId',
      value: '30000000-0000-4000-8000-000000000001',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededTestTypeHoleshotId',
      value: '30000000-0000-4000-8000-000000000002',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededExerciseBackSquatId',
      value: '40000000-0000-4000-8000-000000000001',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededExerciseDeadliftId',
      value: '40000000-0000-4000-8000-000000000002',
      type: 'default',
      enabled: true,
    },
    {
      key: 'seededExercisePowerCleanId',
      value: '40000000-0000-4000-8000-000000000004',
      type: 'default',
      enabled: true,
    },
  ],
  _postman_variable_scope: 'environment',
  _postman_exported_using: 'Holeshot Postman Builder',
};

const collection = {
  info: {
    _postman_id: '8a8c1f00-0000-4000-8000-000000000000',
    name: 'Holeshot BMX Racing API — Exhaustive Test Suite (MVP)',
    description:
      'Modular end-to-end Postman test suite generated against `docs/openapi.json`. Validates Happy Paths, DTO validation (400), JWT & HttpOnly Refresh Cookie lifecycle (401), RBAC & hierarchical visibility `SELECTION > CLUB > PRIVATE` (403/404), uniqueness conflicts (409), and domain invariants (422).',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  event: [
    {
      listen: 'prerequest',
      script: {
        type: 'text/javascript',
        exec: [
          '// Ensure runId and relative ISO dates are initialized even when executing an individual request manually',
          "if (!pm.collectionVariables.get('runId') || pm.collectionVariables.get('runId') === 'local-init') {",
          "  pm.collectionVariables.set('runId', `${Date.now()}-${Math.floor(Math.random() * 10000)}`);",
          '}',
        ],
      },
    },
  ],
  variable: COLLECTION_VARIABLES,
  item: [
    ...buildStageP1Folders(),
    buildStageP2Folder(),
    buildStageP3Folder(),
    buildStageP4Folder(),
    buildStageP5Folder(),
    buildStageP6Folder(),
  ],
};

const postmanDir = path.resolve(process.cwd(), 'postman');
const envDir = path.join(postmanDir, 'environments');
fs.mkdirSync(envDir, { recursive: true });

const collectionPath = path.join(postmanDir, 'holeshot-bmx-api.postman_collection.json');
const environmentPath = path.join(envDir, 'holeshot-local.postman_environment.json');

fs.writeFileSync(collectionPath, `${JSON.stringify(collection, null, 2)}\n`, 'utf8');
fs.writeFileSync(environmentPath, `${JSON.stringify(ENVIRONMENT, null, 2)}\n`, 'utf8');

process.stdout.write(
  `Built Postman collection (${collectionPath}) and environment (${environmentPath})\n`,
);
