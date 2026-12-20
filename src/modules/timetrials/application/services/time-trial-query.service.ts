import { Inject, Injectable } from '@nestjs/common';
import type { Paginated } from '../../../../shared/application/paginated';
import { ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import type { Visibility } from '../../../../shared/domain/visibility.enum';
import { type AthleteReadScope, IamFacade } from '../../../iam';
import { type SessionContext, TrainingFacade } from '../../../training';
import type { TimeTrialRound } from '../../domain/entities/time-trial-round.entity';
import { TimetrialsErrors } from '../../domain/errors/timetrials.errors';
import {
  TIME_TRIAL_BLOCK_REPOSITORY,
  type TimeTrialBlockRepository,
} from '../../domain/repositories/time-trial-block.repository.interface';
import {
  type ListAthleteRoundsFilter,
  type RoundVisibilityScopeFilter,
  TIME_TRIAL_ROUND_REPOSITORY,
  type TimeTrialRoundRepository,
} from '../../domain/repositories/time-trial-round.repository.interface';
import type { TimeTrialsActor } from '../timetrials.facade.types';
import type { TimeTrialBlockDetailView } from '../views/time-trial-block.view';
import type { TimeTrialRoundView } from '../views/time-trial-round.view';

export interface ListAthleteRoundsServiceQuery {
  readonly trackId?: string;
  readonly testTypeId?: string;
  readonly from?: Date;
  readonly to?: Date;
  readonly includeInvalid?: boolean;
  readonly limit: number;
  readonly offset: number;
}

@Injectable()
export class TimeTrialQueryService {
  constructor(
    @Inject(TIME_TRIAL_BLOCK_REPOSITORY)
    private readonly blockRepo: TimeTrialBlockRepository,
    @Inject(TIME_TRIAL_ROUND_REPOSITORY)
    private readonly roundRepo: TimeTrialRoundRepository,
    private readonly iamFacade: IamFacade,
    private readonly trainingFacade: TrainingFacade,
  ) {}

  async listSessionBlocksWithVisibleRounds(
    actor: TimeTrialsActor,
    sessionId: string,
  ): Promise<TimeTrialBlockDetailView[]> {
    const session = await this.trainingFacade.getSessionContext(sessionId);
    if (!session) {
      throw TimetrialsErrors.trainingSessionNotFound();
    }

    await this.assertSessionReadAccess(actor, session);

    const blocks = await this.blockRepo.listBySession(session.id);
    if (blocks.length === 0) {
      return [];
    }

    const allRounds = await this.roundRepo.listByBlocks(blocks.map((b) => b.id));
    const accessCache = new Map<string, boolean>();
    const roundsByBlockId = new Map<string, TimeTrialRoundView[]>();

    for (const round of allRounds) {
      const canRead = await this.canActorReadRound(
        actor,
        round,
        session.organizationId,
        accessCache,
      );
      if (canRead) {
        const list = roundsByBlockId.get(round.blockId) ?? [];
        list.push(round.toSnapshot());
        roundsByBlockId.set(round.blockId, list);
      }
    }

    return blocks.map((block) => ({
      ...block.toSnapshot(),
      rounds: roundsByBlockId.get(block.id) ?? [],
    }));
  }

  async listAthleteRoundsByScope(
    athleteId: string,
    readScope: AthleteReadScope,
    query: ListAthleteRoundsServiceQuery,
  ): Promise<Paginated<TimeTrialRoundView>> {
    if (readScope.kind === 'NONE') {
      throw new ForbiddenError(
        'ATHLETE_ACCESS_DENIED',
        'User is not authorized to read time trial rounds for this athlete',
      );
    }

    if (
      query.from !== undefined &&
      query.to !== undefined &&
      query.from.getTime() > query.to.getTime()
    ) {
      throw TimetrialsErrors.invalidDateRange();
    }

    const visibilityScope: RoundVisibilityScopeFilter =
      readScope.kind === 'OWNER'
        ? { includePrivate: true, allOrigins: true, originOrganizationIds: [] }
        : {
            includePrivate: false,
            allOrigins: readScope.allOrigins,
            originOrganizationIds: readScope.originOrganizationIds,
          };

    const filter: ListAthleteRoundsFilter = {
      ...(query.trackId !== undefined ? { trackId: query.trackId } : {}),
      ...(query.testTypeId !== undefined ? { testTypeId: query.testTypeId } : {}),
      ...(query.from !== undefined ? { from: query.from } : {}),
      ...(query.to !== undefined ? { to: query.to } : {}),
      ...(query.includeInvalid !== undefined
        ? { includeInvalid: query.includeInvalid }
        : {}),
      visibilityScope,
    };

    const { items, total } = await this.roundRepo.listByAthlete(athleteId, filter, {
      limit: query.limit,
      offset: query.offset,
    });

    return {
      items: items.map((round) => round.toSnapshot()),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async invalidateRecordedRound(
    actor: TimeTrialsActor,
    roundId: string,
    reason: string,
  ): Promise<TimeTrialRoundView> {
    const round = await this.roundRepo.findById(roundId);
    if (!round) {
      throw TimetrialsErrors.timeTrialRoundNotFound();
    }

    const block = await this.blockRepo.findById(round.blockId);
    if (!block) {
      throw TimetrialsErrors.timeTrialBlockNotFound();
    }

    const session = await this.trainingFacade.getSessionContext(block.sessionId);
    if (!session) {
      throw TimetrialsErrors.trainingSessionNotFound();
    }

    const isRoundOwner =
      (actor.athleteProfileId !== null && actor.athleteProfileId === round.athleteId) ||
      (session.organizationId === null && session.createdBy === actor.userId);

    const isSessionStaff =
      !isRoundOwner &&
      session.organizationId !== null &&
      (await this.iamFacade.isStaffOf(actor.userId, session.organizationId));

    if (!isRoundOwner && !isSessionStaff) {
      throw TimetrialsErrors.roundInvalidationDenied();
    }

    round.invalidateRound(reason);
    await this.roundRepo.updateValidationState(round);
    return round.toSnapshot();
  }

  private async assertSessionReadAccess(
    actor: TimeTrialsActor,
    session: SessionContext,
  ): Promise<void> {
    if (session.organizationId === null) {
      if (session.createdBy !== actor.userId) {
        throw TimetrialsErrors.trainingSessionNotFound();
      }
      return;
    }

    const roles = await this.iamFacade.getActiveRoles(
      actor.userId,
      session.organizationId,
    );
    if (roles.length === 0) {
      throw TimetrialsErrors.trainingSessionNotFound();
    }
  }

  private async canActorReadRound(
    actor: TimeTrialsActor,
    round: TimeTrialRound,
    originOrganizationId: string | null,
    cache: Map<string, boolean>,
  ): Promise<boolean> {
    if (actor.athleteProfileId !== null && actor.athleteProfileId === round.athleteId) {
      return true;
    }

    const cacheKey = `${round.athleteId}:${round.visibility satisfies Visibility}`;
    const cached = cache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    const allowed = await this.iamFacade.canReadAthleteRecord(
      actor.userId,
      round.athleteId,
      {
        visibility: round.visibility,
        originOrganizationId,
      },
    );
    cache.set(cacheKey, allowed);
    return allowed;
  }
}
