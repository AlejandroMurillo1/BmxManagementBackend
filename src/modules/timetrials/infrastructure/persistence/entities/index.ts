import { TestTypeOrmEntity } from './test-type.orm-entity';
import { TimeTrialBlockOrmEntity } from './time-trial-block.orm-entity';
import { TimeTrialRoundOrmEntity } from './time-trial-round.orm-entity';
import { TrackOrmEntity } from './track.orm-entity';

export {
  TestTypeOrmEntity,
  TimeTrialBlockOrmEntity,
  TimeTrialRoundOrmEntity,
  TrackOrmEntity,
};

export const TIMETRIALS_ORM_ENTITIES = [
  TrackOrmEntity,
  TestTypeOrmEntity,
  TimeTrialBlockOrmEntity,
  TimeTrialRoundOrmEntity,
];
