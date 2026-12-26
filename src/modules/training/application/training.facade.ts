import { Injectable } from '@nestjs/common';
import { TrainingSessionService } from './services/training-session.service';
import type { SessionContext } from './training.facade.types';

@Injectable()
export class TrainingFacade {
  constructor(private readonly sessionService: TrainingSessionService) {}

  async getSessionContext(sessionId: string): Promise<SessionContext | null> {
    return this.sessionService.findSessionContextById(sessionId);
  }

  async getSessionContexts(sessionIds: readonly string[]): Promise<SessionContext[]> {
    return this.sessionService.findSessionContextsByIds(sessionIds);
  }

  computeSrpe(
    rpeFatigue: number | null,
    durationMinutes: number | null,
  ): number | null {
    return this.sessionService.computeSessionSrpe(rpeFatigue, durationMinutes);
  }
}
