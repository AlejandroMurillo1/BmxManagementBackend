import type { TimeTrialBlockProps } from '../../domain/entities/time-trial-block.entity';
import type { TimeTrialRoundView } from './time-trial-round.view';

export type TimeTrialBlockSummaryView = TimeTrialBlockProps;

export interface TimeTrialBlockDetailView extends TimeTrialBlockSummaryView {
  readonly rounds: readonly TimeTrialRoundView[];
}
