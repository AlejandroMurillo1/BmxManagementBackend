import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EquipmentFacade } from './application/equipment.facade';
import { BikeSetupService } from './application/services/bike-setup.service';
import { TireSpecService } from './application/services/tire-spec.service';
import { BIKE_SETUP_REPOSITORY } from './domain/repositories/bike-setup.repository.interface';
import { TIRE_SPEC_REPOSITORY } from './domain/repositories/tire-spec.repository.interface';
import { BikeSnapshotBuilderService } from './domain/services/bike-snapshot-builder.service';
import { GearingCalculatorService } from './domain/services/gearing-calculator.service';
import { EQUIPMENT_ORM_ENTITIES } from './infrastructure/persistence/entities';
import { TypeOrmBikeSetupRepository } from './infrastructure/persistence/repositories/typeorm-bike-setup.repository';
import { TypeOrmTireSpecRepository } from './infrastructure/persistence/repositories/typeorm-tire-spec.repository';
import { BikeSetupController } from './presentation/controllers/bike-setup.controller';
import { GearingCalculationController } from './presentation/controllers/gearing-calculation.controller';
import { TireSpecController } from './presentation/controllers/tire-spec.controller';

@Module({
  imports: [TypeOrmModule.forFeature(EQUIPMENT_ORM_ENTITIES)],
  controllers: [TireSpecController, GearingCalculationController, BikeSetupController],
  providers: [
    { provide: TIRE_SPEC_REPOSITORY, useClass: TypeOrmTireSpecRepository },
    { provide: BIKE_SETUP_REPOSITORY, useClass: TypeOrmBikeSetupRepository },
    { provide: GearingCalculatorService, useClass: GearingCalculatorService },
    {
      provide: BikeSnapshotBuilderService,
      useFactory: (gearing: GearingCalculatorService) =>
        new BikeSnapshotBuilderService(gearing),
      inject: [GearingCalculatorService],
    },
    TireSpecService,
    BikeSetupService,
    EquipmentFacade,
  ],
  exports: [EquipmentFacade],
})
export class EquipmentModule {}
