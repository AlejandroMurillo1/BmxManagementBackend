import type { BikeSetup } from '../entities/bike-setup.entity';

export const BIKE_SETUP_REPOSITORY = Symbol('BIKE_SETUP_REPOSITORY');

export interface BikeSetupRepository {
  findById(id: string): Promise<BikeSetup | null>;
  listByAthlete(athleteId: string, includeArchived: boolean): Promise<BikeSetup[]>;
  findPrimaryByAthlete(athleteId: string): Promise<BikeSetup | null>;
  countActiveByAthlete(athleteId: string): Promise<number>;
  clearPrimaryForAthlete(athleteId: string): Promise<void>;
  save(bike: BikeSetup): Promise<void>;
}
