import type { MeasurementMethod } from '../../domain/enums/measurement-method.enum';

export interface OneRmView {
  readonly id: string;
  readonly athleteId: string;
  readonly exerciseId: string;
  readonly exerciseName: string;
  readonly weightKg: number;
  readonly relativeStrengthRatio: number | null;
  readonly measurementMethod: MeasurementMethod;
  readonly isVerified: boolean;
  readonly recordedAt: string;
  readonly recordedBy: string;
  readonly notes: string | null;
  readonly createdAt: Date;
}
