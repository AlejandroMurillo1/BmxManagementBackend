import { Injectable } from '@nestjs/common';
import type {
  BikeSnapshotV1,
  ComputedGearing,
  GearingInput,
} from '../domain/value-objects/bike-snapshot';
import type {
  BikeSetupSummary,
  BuildBikeSnapshotRequest,
} from './equipment.facade.types';
import { BikeSetupService } from './services/bike-setup.service';

@Injectable()
export class EquipmentFacade {
  constructor(private readonly bikeSetupService: BikeSetupService) {}

  async getBikeSetup(bikeSetupId: string): Promise<BikeSetupSummary | null> {
    return this.bikeSetupService.findSummaryById(bikeSetupId);
  }

  async getPrimaryBikeSetup(athleteId: string): Promise<BikeSetupSummary | null> {
    return this.bikeSetupService.findPrimarySummaryByAthlete(athleteId);
  }

  computeGearing(input: GearingInput): ComputedGearing {
    return this.bikeSetupService.computeGearing(input);
  }

  async buildBikeSnapshot(input: BuildBikeSnapshotRequest): Promise<BikeSnapshotV1> {
    return this.bikeSetupService.buildSnapshot(input);
  }
}
