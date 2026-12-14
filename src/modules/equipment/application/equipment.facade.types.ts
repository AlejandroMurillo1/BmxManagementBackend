import type { WheelClass } from '../domain/enums/wheel-class.enum';
import type { ComputedGearing } from '../domain/value-objects/bike-snapshot';

export interface BikeSetupSummary {
  readonly id: string;
  readonly athleteId: string;
  readonly name: string;
  readonly wheelClass: WheelClass;
  readonly isPrimary: boolean;
  readonly isActive: boolean;
  readonly computedGearing: ComputedGearing;
}

export interface BuildBikeSnapshotRequest {
  readonly athleteId: string;
  readonly bikeSetupId: string | null;
  readonly psiFront?: number | null;
  readonly psiRear?: number | null;
}
