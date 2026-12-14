import type { WheelClass } from '../enums/wheel-class.enum';

export interface GearingInput {
  readonly chainringTeeth: number;
  readonly rearCogTeeth: number;
  readonly rearTireCircumferenceMm: number;
  readonly rearTireDiameterIn: number;
  readonly crankLengthMm: number;
}

export interface ComputedGearing {
  readonly rolloutM: number;
  readonly gearInches: number;
  readonly gainRatio: number;
}

export interface TireSnapshot {
  readonly id: string;
  readonly brand: string;
  readonly model: string;
  readonly sizeLabel: string;
  readonly effectiveCircumferenceMm: number;
  readonly effectiveDiameterIn: number;
}

export interface BikeSnapshotV1 {
  readonly schemaVersion: 1;
  readonly bikeSetupId: string;
  readonly name: string;
  readonly wheelClass: WheelClass;
  readonly frame: string | null;
  readonly frameSize: string | null;
  readonly handlebar: string | null;
  readonly handlebarRiseIn: number | null;
  readonly crankLengthMm: number;
  readonly chainringTeeth: number;
  readonly rearCogTeeth: number;
  readonly rearTire: TireSnapshot;
  readonly frontTire: TireSnapshot | null;
  readonly psiFront: number | null;
  readonly psiRear: number | null;
  readonly computedGearing: ComputedGearing;
  readonly capturedAt: string;
}
