import type { TimeTrialBlock } from '../entities/time-trial-block.entity';

export const TIME_TRIAL_BLOCK_REPOSITORY = Symbol('TIME_TRIAL_BLOCK_REPOSITORY');

export interface TimeTrialBlockRepository {
  findById(id: string): Promise<TimeTrialBlock | null>;
  findByIds(ids: readonly string[]): Promise<TimeTrialBlock[]>;
  listBySession(sessionId: string): Promise<TimeTrialBlock[]>;
  save(block: TimeTrialBlock): Promise<void>;
}
