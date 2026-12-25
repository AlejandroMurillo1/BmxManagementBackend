import { roundTo } from '../../../../shared/domain/rounding';
import { AnalyticsErrors } from '../errors/analytics.errors';

export type RestDurationBucket = '<120s' | '120-239s' | '240-359s' | '>=360s';

export interface BlockRoundSample {
  readonly roundId: string;
  readonly roundNumber: number;
  readonly timeMs: number;
  readonly restSeconds: number | null;
}

export interface RecoveryTransition {
  readonly fromRoundId: string;
  readonly toRoundId: string;
  readonly fromRoundNumber: number;
  readonly toRoundNumber: number;
  readonly restSeconds: number | null;
  readonly deltaMs: number;
  readonly deltaPct: number;
}

export interface RecoveryAnalysisResult {
  readonly transitions: RecoveryTransition[];
  readonly bestRestBucket: RestDurationBucket | null;
  readonly avgDeltaMs: number | null;
}

export class RecoveryAnalyzerService {
  analyzeBlockRecovery(rounds: readonly BlockRoundSample[]): RecoveryAnalysisResult {
    for (const sample of rounds) {
      this.validateSample(sample);
    }

    if (rounds.length < 2) {
      return {
        transitions: [],
        bestRestBucket: null,
        avgDeltaMs: null,
      };
    }

    const ordered = [...rounds].sort((a, b) => a.roundNumber - b.roundNumber);
    const transitions: RecoveryTransition[] = [];

    for (let i = 1; i < ordered.length; i++) {
      const prev = ordered[i - 1]!;
      const curr = ordered[i]!;
      const deltaMs = curr.timeMs - prev.timeMs;
      const deltaPct = roundTo((deltaMs / prev.timeMs) * 100, 2);

      transitions.push({
        fromRoundId: prev.roundId,
        toRoundId: curr.roundId,
        fromRoundNumber: prev.roundNumber,
        toRoundNumber: curr.roundNumber,
        restSeconds: curr.restSeconds,
        deltaMs,
        deltaPct,
      });
    }

    const totalDeltaMs = transitions.reduce((acc, t) => acc + t.deltaMs, 0);
    const avgDeltaMs = roundTo(totalDeltaMs / transitions.length, 2);
    const bestRestBucket = this.resolveBestRestBucket(transitions);

    return {
      transitions,
      bestRestBucket,
      avgDeltaMs,
    };
  }

  private validateSample(sample: BlockRoundSample): void {
    if (!Number.isInteger(sample.roundNumber) || sample.roundNumber < 1) {
      throw AnalyticsErrors.invalidRoundSample(
        'roundNumber',
        'roundNumber must be an integer >= 1',
      );
    }
    if (!Number.isInteger(sample.timeMs) || sample.timeMs <= 0) {
      throw AnalyticsErrors.invalidRoundSample(
        'timeMs',
        'timeMs must be a positive integer',
      );
    }
    if (
      sample.restSeconds !== null &&
      (!Number.isInteger(sample.restSeconds) || sample.restSeconds < 0)
    ) {
      throw AnalyticsErrors.invalidRoundSample(
        'restSeconds',
        'restSeconds must be null or a non-negative integer',
      );
    }
  }

  private resolveBestRestBucket(
    transitions: readonly RecoveryTransition[],
  ): RestDurationBucket | null {
    const totalsByBucket = new Map<
      RestDurationBucket,
      { sumDeltaMs: number; count: number }
    >();

    for (const transition of transitions) {
      if (transition.restSeconds === null) {
        continue;
      }
      const bucket = this.classifyRestBucket(transition.restSeconds);
      const current = totalsByBucket.get(bucket) ?? { sumDeltaMs: 0, count: 0 };
      totalsByBucket.set(bucket, {
        sumDeltaMs: current.sumDeltaMs + transition.deltaMs,
        count: current.count + 1,
      });
    }

    let bestBucket: RestDurationBucket | null = null;
    let lowestAvgDeltaMs = Number.POSITIVE_INFINITY;

    for (const [bucket, stats] of totalsByBucket.entries()) {
      const avg = stats.sumDeltaMs / stats.count;
      if (avg < lowestAvgDeltaMs) {
        lowestAvgDeltaMs = avg;
        bestBucket = bucket;
      }
    }

    return bestBucket;
  }

  private classifyRestBucket(restSeconds: number): RestDurationBucket {
    if (restSeconds < 120) {
      return '<120s';
    }
    if (restSeconds < 240) {
      return '120-239s';
    }
    if (restSeconds < 360) {
      return '240-359s';
    }
    return '>=360s';
  }
}
