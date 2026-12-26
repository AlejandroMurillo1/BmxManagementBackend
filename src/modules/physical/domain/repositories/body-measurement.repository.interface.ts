import type { BodyMeasurement } from '../entities/body-measurement.entity';

export const BODY_MEASUREMENT_REPOSITORY = Symbol('BODY_MEASUREMENT_REPOSITORY');

export interface ListAthleteBodyMeasurementsFilter {
  readonly from?: string;
  readonly to?: string;
}

export interface BodyMeasurementPaginationPage {
  readonly limit: number;
  readonly offset: number;
}

export interface BodyMeasurementRepository {
  findById(id: string): Promise<BodyMeasurement | null>;
  listByAthlete(
    athleteId: string,
    filter: ListAthleteBodyMeasurementsFilter,
    page: BodyMeasurementPaginationPage,
  ): Promise<{ items: BodyMeasurement[]; total: number }>;
  findLatestOnOrBefore(
    athleteId: string,
    onOrBeforeDate: string,
  ): Promise<BodyMeasurement | null>;
  save(measurement: BodyMeasurement): Promise<void>;
}
