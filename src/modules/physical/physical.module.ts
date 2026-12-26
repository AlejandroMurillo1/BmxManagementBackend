import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IamModule, OrgRoleGuard } from '../iam';
import { PhysicalFacade } from './application/physical.facade';
import { BodyMeasurementService } from './application/services/body-measurement.service';
import { ExerciseService } from './application/services/exercise.service';
import { OneRmService } from './application/services/one-rm.service';
import { BODY_MEASUREMENT_REPOSITORY } from './domain/repositories/body-measurement.repository.interface';
import { EXERCISE_REPOSITORY } from './domain/repositories/exercise.repository.interface';
import { ONE_RM_RECORD_REPOSITORY } from './domain/repositories/one-rm-record.repository.interface';
import { RelativeStrengthCalculatorService } from './domain/services/relative-strength-calculator.service';
import { PHYSICAL_ORM_ENTITIES } from './infrastructure/persistence/entities';
import { TypeOrmBodyMeasurementRepository } from './infrastructure/persistence/repositories/typeorm-body-measurement.repository';
import { TypeOrmExerciseRepository } from './infrastructure/persistence/repositories/typeorm-exercise.repository';
import { TypeOrmOneRmRecordRepository } from './infrastructure/persistence/repositories/typeorm-one-rm-record.repository';
import { BodyMeasurementController } from './presentation/controllers/body-measurement.controller';
import { ExerciseController } from './presentation/controllers/exercise.controller';
import { OneRmController } from './presentation/controllers/one-rm.controller';

@Module({
  imports: [IamModule, TypeOrmModule.forFeature([...PHYSICAL_ORM_ENTITIES])],
  controllers: [ExerciseController, OneRmController, BodyMeasurementController],
  providers: [
    { provide: EXERCISE_REPOSITORY, useClass: TypeOrmExerciseRepository },
    {
      provide: ONE_RM_RECORD_REPOSITORY,
      useClass: TypeOrmOneRmRecordRepository,
    },
    {
      provide: BODY_MEASUREMENT_REPOSITORY,
      useClass: TypeOrmBodyMeasurementRepository,
    },
    {
      provide: RelativeStrengthCalculatorService,
      useClass: RelativeStrengthCalculatorService,
    },
    OrgRoleGuard,
    ExerciseService,
    OneRmService,
    BodyMeasurementService,
    PhysicalFacade,
  ],
  exports: [PhysicalFacade],
})
export class PhysicalModule {}
