export interface PhysicalActor {
  readonly userId: string;
  readonly athleteProfileId: string | null;
}

export interface LatestBodyWeightSummary {
  readonly weightKg: number;
  readonly recordedAt: string;
}

export interface LatestOneRmSummary {
  readonly exerciseId: string;
  readonly exerciseName: string;
  readonly weightKg: number;
  readonly relativeStrengthRatio: number | null;
  readonly isVerified: boolean;
  readonly recordedAt: string;
}
