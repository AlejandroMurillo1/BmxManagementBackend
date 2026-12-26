import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IamModule } from '../iam';
import { AttendanceService } from './application/services/attendance.service';
import { TrainingCycleService } from './application/services/training-cycle.service';
import { TrainingSessionService } from './application/services/training-session.service';
import { TrainingFacade } from './application/training.facade';
import { SESSION_ATTENDANCE_REPOSITORY } from './domain/repositories/session-attendance.repository.interface';
import { TRAINING_CYCLE_REPOSITORY } from './domain/repositories/training-cycle.repository.interface';
import { TRAINING_SESSION_REPOSITORY } from './domain/repositories/training-session.repository.interface';
import { SessionAccessPolicyService } from './domain/services/session-access-policy.service';
import { TrainingLoadCalculatorService } from './domain/services/training-load-calculator.service';
import { TRAINING_ORM_ENTITIES } from './infrastructure/persistence/entities';
import { TypeOrmSessionAttendanceRepository } from './infrastructure/persistence/repositories/typeorm-session-attendance.repository';
import { TypeOrmTrainingCycleRepository } from './infrastructure/persistence/repositories/typeorm-training-cycle.repository';
import { TypeOrmTrainingSessionRepository } from './infrastructure/persistence/repositories/typeorm-training-session.repository';
import { AttendanceController } from './presentation/controllers/attendance.controller';
import { TrainingCycleController } from './presentation/controllers/training-cycle.controller';
import { TrainingSessionController } from './presentation/controllers/training-session.controller';

@Module({
  imports: [IamModule, TypeOrmModule.forFeature(TRAINING_ORM_ENTITIES)],
  controllers: [
    TrainingCycleController,
    TrainingSessionController,
    AttendanceController,
  ],
  providers: [
    { provide: TRAINING_CYCLE_REPOSITORY, useClass: TypeOrmTrainingCycleRepository },
    { provide: TRAINING_SESSION_REPOSITORY, useClass: TypeOrmTrainingSessionRepository },
    {
      provide: SESSION_ATTENDANCE_REPOSITORY,
      useClass: TypeOrmSessionAttendanceRepository,
    },
    { provide: SessionAccessPolicyService, useClass: SessionAccessPolicyService },
    { provide: TrainingLoadCalculatorService, useClass: TrainingLoadCalculatorService },
    TrainingCycleService,
    TrainingSessionService,
    AttendanceService,
    TrainingFacade,
  ],
  exports: [TrainingFacade],
})
export class TrainingModule {}
