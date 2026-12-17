import { Injectable } from '@nestjs/common';
import { TrainingSessionService } from './services/training-session.service';
import type { SessionContext } from './training.facade.types';

@Injectable()
export class TrainingFacade {
  constructor(private readonly sessionService: TrainingSessionService) {}

  async getSessionContext(sessionId: string): Promise<SessionContext | null> {
    return this.sessionService.findContextById(sessionId);
  }

  async getSessionContexts(sessionIds: readonly string[]): Promise<SessionContext[]> {
    return this.sessionService.findContextsByIds(sessionIds);
  }

  computeSrpe(
    rpeFatigue: number | null,
    durationMinutes: number | null,
  ): number | null {
    return this.sessionService.computeSrpe(rpeFatigue, durationMinutes);
  }
}
