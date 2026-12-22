import { Injectable } from '@nestjs/common';
import type {
  LatestBodyWeightSummary,
  LatestOneRmSummary,
} from './physical.facade.types';
import { BodyMeasurementService } from './services/body-measurement.service';
import { OneRmService } from './services/one-rm.service';

@Injectable()
export class PhysicalFacade {
  constructor(
    private readonly bodyMeasurementService: BodyMeasurementService,
    private readonly oneRmService: OneRmService,
  ) {}

  async getLatestBodyWeight(
    athleteId: string,
    onOrBeforeDate?: string,
  ): Promise<LatestBodyWeightSummary | null> {
    return this.bodyMeasurementService.findLatestBodyWeightSummary(
      athleteId,
      onOrBeforeDate,
    );
  }

  async getLatestOneRms(athleteId: string): Promise<LatestOneRmSummary[]> {
    return this.oneRmService.getLatestOneRmsForAthlete(athleteId);
  }

  computeRelativeStrength(
    oneRmWeightKg: number,
    bodyWeightKg: number | null,
  ): number | null {
    return this.oneRmService.computeRelativeStrength(oneRmWeightKg, bodyWeightKg);
  }
}
