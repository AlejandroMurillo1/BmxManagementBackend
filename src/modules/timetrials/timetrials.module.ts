import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EquipmentModule } from '../equipment';
import { IamModule, OrgRoleGuard } from '../iam';
import { TrainingModule } from '../training';
import { TestTypeService } from './application/services/test-type.service';
import { TimeTrialQueryService } from './application/services/time-trial-query.service';
import { TimeTrialRecordingService } from './application/services/time-trial-recording.service';
import { TrackService } from './application/services/track.service';
import { TimeTrialsFacade } from './application/timetrials.facade';
import { TEST_TYPE_REPOSITORY } from './domain/repositories/test-type.repository.interface';
import { TIME_TRIAL_BLOCK_REPOSITORY } from './domain/repositories/time-trial-block.repository.interface';
import { TIME_TRIAL_ROUND_REPOSITORY } from './domain/repositories/time-trial-round.repository.interface';
import { TRACK_REPOSITORY } from './domain/repositories/track.repository.interface';
import { TIMETRIALS_ORM_ENTITIES } from './infrastructure/persistence/entities';
import { TypeOrmTestTypeRepository } from './infrastructure/persistence/repositories/typeorm-test-type.repository';
import { TypeOrmTimeTrialBlockRepository } from './infrastructure/persistence/repositories/typeorm-time-trial-block.repository';
import { TypeOrmTimeTrialRoundRepository } from './infrastructure/persistence/repositories/typeorm-time-trial-round.repository';
import { TypeOrmTrackRepository } from './infrastructure/persistence/repositories/typeorm-track.repository';
import { TestTypeController } from './presentation/controllers/test-type.controller';
import { TimeTrialController } from './presentation/controllers/time-trial.controller';
import { TrackController } from './presentation/controllers/track.controller';

@Module({
  imports: [
    IamModule,
    EquipmentModule,
    TrainingModule,
    TypeOrmModule.forFeature(TIMETRIALS_ORM_ENTITIES),
  ],
  controllers: [TrackController, TestTypeController, TimeTrialController],
  providers: [
    { provide: TRACK_REPOSITORY, useClass: TypeOrmTrackRepository },
    { provide: TEST_TYPE_REPOSITORY, useClass: TypeOrmTestTypeRepository },
    {
      provide: TIME_TRIAL_BLOCK_REPOSITORY,
      useClass: TypeOrmTimeTrialBlockRepository,
    },
    {
      provide: TIME_TRIAL_ROUND_REPOSITORY,
      useClass: TypeOrmTimeTrialRoundRepository,
    },
    OrgRoleGuard,
    TrackService,
    TestTypeService,
    TimeTrialRecordingService,
    TimeTrialQueryService,
    TimeTrialsFacade,
  ],
  exports: [TimeTrialsFacade],
})
export class TimeTrialsModule {}
