export type RecordedWheelClass = 'CLASS_20' | 'CRUISER_24';

export interface RecordedComputedGearing {
  readonly rolloutM: number;
  readonly gearInches: number;
  readonly gainRatio: number;
}

export interface RecordedTireSnapshot {
  readonly id: string;
  readonly brand: string;
  readonly model: string;
  readonly sizeLabel: string;
  readonly effectiveCircumferenceMm: number;
  readonly effectiveDiameterIn: number;
}

export interface RecordedBikeSnapshot {
  readonly schemaVersion: 1;
  readonly bikeSetupId: string;
  readonly name: string;
  readonly wheelClass: RecordedWheelClass;
  readonly frame: string | null;
  readonly frameSize: string | null;
  readonly handlebar: string | null;
  readonly handlebarRiseIn: number | null;
  readonly crankLengthMm: number;
  readonly chainringTeeth: number;
  readonly rearCogTeeth: number;
  readonly rearTire: RecordedTireSnapshot;
  readonly frontTire: RecordedTireSnapshot | null;
  readonly psiFront: number | null;
  readonly psiRear: number | null;
  readonly computedGearing: RecordedComputedGearing;
  readonly capturedAt: string;
}
