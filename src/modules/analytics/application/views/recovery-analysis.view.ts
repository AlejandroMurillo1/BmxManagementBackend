import type {
  RecoveryTransition,
  RestDurationBucket,
} from '../../domain/services/recovery-analyzer.service';

export interface RecoveryAnalysisView {
  readonly athleteId: string;
  readonly blockId: string;
  readonly roundsCount: number;
  readonly transitions: RecoveryTransition[];
  readonly bestRestBucket: RestDurationBucket | null;
  readonly avgDeltaMs: number | null;
}
