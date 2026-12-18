import type { Visibility } from '../../../../shared/domain/visibility.enum';

export const TIMETRIALS_EVENTS = {
  ROUND_RECORDED: 'timetrials.round.recorded',
} as const;

export interface RoundRecordedEvent {
  readonly roundId: string;
  readonly blockId: string;
  readonly sessionId: string;
  readonly organizationId: string | null;
  readonly trackId: string | null;
  readonly testTypeId: string;
  readonly athleteId: string;
  readonly timeMs: number;
  readonly visibility: Visibility;
  readonly recordedAt: string;
}
