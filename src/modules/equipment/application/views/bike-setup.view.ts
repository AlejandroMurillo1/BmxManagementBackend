import type { WheelClass } from '../../domain/enums/wheel-class.enum';
import type { ComputedGearing } from '../../domain/value-objects/bike-snapshot';

export interface BikeSetupView {
  readonly id: string;
  readonly athleteId: string;
  readonly name: string;
  readonly wheelClass: WheelClass;
  readonly frame: string | null;
  readonly frameSize: string | null;
  readonly handlebar: string | null;
  readonly handlebarRiseIn: number | null;
  readonly crankLengthMm: number;
  readonly chainringTeeth: number;
  readonly rearCogTeeth: number;
  readonly rearTireId: string;
  readonly frontTireId: string | null;
  readonly defaultPsiFront: number | null;
  readonly defaultPsiRear: number | null;
  readonly isPrimary: boolean;
  readonly isActive: boolean;
  readonly computedGearing: ComputedGearing;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
