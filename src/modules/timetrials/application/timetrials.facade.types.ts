import type { SurfaceType } from '../domain/enums/surface-type.enum';
import type { TestTypeCategory } from '../domain/enums/test-type-category.enum';

export interface TimeTrialsActor {
  readonly userId: string;
  readonly athleteProfileId: string | null;
}

export interface TrackSummary {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly lengthMeters: number | null;
  readonly surfaceType: SurfaceType | null;
  readonly isVerified: boolean;
}

export interface TestTypeSummary {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly category: TestTypeCategory;
  readonly distanceMeters: number | null;
  readonly isSystemDefault: boolean;
}
