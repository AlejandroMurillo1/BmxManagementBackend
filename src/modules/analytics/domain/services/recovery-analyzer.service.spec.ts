import { RecoveryAnalyzerService } from './recovery-analyzer.service';

describe('RecoveryAnalyzerService', () => {
  const analyzer = new RecoveryAnalyzerService();

  it('[AN-REC-01] should compute consecutive deltaMs, deltaPct, avgDeltaMs and bestRestBucket for ordered block rounds', () => {
    const result = analyzer.analyzeBlockRecovery([
      { roundId: 'r-1', roundNumber: 1, timeMs: 32000, restSeconds: null },
      { roundId: 'r-2', roundNumber: 2, timeMs: 31500, restSeconds: 180 },
      { roundId: 'r-3', roundNumber: 3, timeMs: 32100, restSeconds: 60 },
    ]);

    expect(result).toEqual({
      transitions: [
        {
          fromRoundId: 'r-1',
          toRoundId: 'r-2',
          fromRoundNumber: 1,
          toRoundNumber: 2,
          restSeconds: 180,
          deltaMs: -500,
          deltaPct: -1.56,
        },
        {
          fromRoundId: 'r-2',
          toRoundId: 'r-3',
          fromRoundNumber: 2,
          toRoundNumber: 3,
          restSeconds: 60,
          deltaMs: 600,
          deltaPct: 1.9,
        },
      ],
      bestRestBucket: '120-239s',
      avgDeltaMs: 50,
    });
  });

  it('[AN-REC-02] should return empty transitions and null aggregates for 0 or 1 round', () => {
    expect(analyzer.analyzeBlockRecovery([])).toEqual({
      transitions: [],
      bestRestBucket: null,
      avgDeltaMs: null,
    });

    expect(
      analyzer.analyzeBlockRecovery([
        { roundId: 'r-1', roundNumber: 1, timeMs: 31800, restSeconds: null },
      ]),
    ).toEqual({
      transitions: [],
      bestRestBucket: null,
      avgDeltaMs: null,
    });
  });

  it('[AN-REC-03] should sort unordered input rounds by roundNumber ASC before computing transitions and evaluate all rest buckets (240-359s and >=360s)', () => {
    const result = analyzer.analyzeBlockRecovery([
      { roundId: 'r-4', roundNumber: 4, timeMs: 30900, restSeconds: 400 },
      { roundId: 'r-2', roundNumber: 2, timeMs: 31800, restSeconds: 260 },
      { roundId: 'r-1', roundNumber: 1, timeMs: 32000, restSeconds: null },
      { roundId: 'r-3', roundNumber: 3, timeMs: 31700, restSeconds: 300 },
    ]);

    expect(result.transitions.map((t) => [t.fromRoundNumber, t.toRoundNumber])).toEqual([
      [1, 2],
      [2, 3],
      [3, 4],
    ]);
    // 240-359s avg deltaMs = (-200 + -100)/2 = -150; >=360s avg deltaMs = -800 -> best is '>=360s'
    expect(result.bestRestBucket).toBe('>=360s');
    expect(result.avgDeltaMs).toBe(-366.67);
  });

  it('[AN-REC-04] should compute transitions with bestRestBucket = null when all restSeconds are null and reject invalid samples', () => {
    const result = analyzer.analyzeBlockRecovery([
      { roundId: 'r-1', roundNumber: 1, timeMs: 30000, restSeconds: null },
      { roundId: 'r-2', roundNumber: 2, timeMs: 30300, restSeconds: null },
    ]);

    expect(result.transitions).toHaveLength(1);
    expect(result.transitions[0]?.restSeconds).toBeNull();
    expect(result.transitions[0]?.deltaMs).toBe(300);
    expect(result.transitions[0]?.deltaPct).toBe(1);
    expect(result.bestRestBucket).toBeNull();
    expect(result.avgDeltaMs).toBe(300);

    expect(() =>
      analyzer.analyzeBlockRecovery([
        { roundId: 'r-1', roundNumber: 0, timeMs: 30000, restSeconds: null },
      ]),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND_SAMPLE' }));

    expect(() =>
      analyzer.analyzeBlockRecovery([
        { roundId: 'r-1', roundNumber: 1, timeMs: 0, restSeconds: null },
      ]),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND_SAMPLE' }));

    expect(() =>
      analyzer.analyzeBlockRecovery([
        { roundId: 'r-1', roundNumber: 1, timeMs: 30000, restSeconds: -5 },
      ]),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ROUND_SAMPLE' }));
  });
});
