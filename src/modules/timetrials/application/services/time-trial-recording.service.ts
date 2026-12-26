import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/application/unit-of-work.port';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { Visibility } from '../../../../shared/domain/visibility.enum';
import { EquipmentFacade } from '../../../equipment';
import { IamFacade } from '../../../iam';
import { type SessionContext, SessionStatus, TrainingFacade } from '../../../training';
import { TimeTrialBlock } from '../../domain/entities/time-trial-block.entity';
import { TimeTrialRound } from '../../domain/entities/time-trial-round.entity';
import type { TimingMethod } from '../../domain/enums/timing-method.enum';
import type { TrackCondition } from '../../domain/enums/track-condition.enum';
import type { WindCondition } from '../../domain/enums/wind-condition.enum';
import { TimetrialsErrors } from '../../domain/errors/timetrials.errors';
import {
  type RoundRecordedEvent,
  TIMETRIALS_EVENTS,
} from '../../domain/events/round-recorded.event';
import {
  TEST_TYPE_REPOSITORY,
  type TestTypeRepository,
} from '../../domain/repositories/test-type.repository.interface';
import {
  TIME_TRIAL_BLOCK_REPOSITORY,
  type TimeTrialBlockRepository,
} from '../../domain/repositories/time-trial-block.repository.interface';
import {
  TIME_TRIAL_ROUND_REPOSITORY,
  type TimeTrialRoundRepository,
} from '../../domain/repositories/time-trial-round.repository.interface';
import type { SplitEntry } from '../../domain/value-objects/split-entry';
import type { TimeTrialsActor } from '../timetrials.facade.types';
import type { TimeTrialBlockSummaryView } from '../views/time-trial-block.view';
import type { TimeTrialRoundView } from '../views/time-trial-round.view';

export interface CreateSessionBlockServiceInput {
  readonly testTypeId: string;
  readonly trackCondition: TrackCondition;
  readonly windCondition?: WindCondition | null;
  readonly timingMethod: TimingMethod;
  readonly hasRivals?: boolean;
  readonly notes?: string | null;
}

export interface RecordBlockRoundServiceInput {
  readonly athleteId: string;
  readonly roundNumber: number;
  readonly timeMs: number;
  readonly reactionTimeMs?: number | null;
  readonly restSeconds?: number | null;
  readonly splits?: readonly SplitEntry[] | null;
  readonly bikeSetupId?: string | null;
  readonly psiFront?: number | null;
  readonly psiRear?: number | null;
  readonly visibility?: Visibility;
  readonly recordedAt?: Date;
}

@Injectable()
export class TimeTrialRecordingService {
  constructor(
    @Inject(TIME_TRIAL_BLOCK_REPOSITORY)
    private readonly blockRepo: TimeTrialBlockRepository,
    @Inject(TIME_TRIAL_ROUND_REPOSITORY)
    private readonly roundRepo: TimeTrialRoundRepository,
    @Inject(TEST_TYPE_REPOSITORY)
    private readonly testTypeRepo: TestTypeRepository,
    private readonly iamFacade: IamFacade,
    private readonly equipmentFacade: EquipmentFacade,
    private readonly trainingFacade: TrainingFacade,
    private readonly eventEmitter: EventEmitter2,
    @Inject(UNIT_OF_WORK)
    private readonly uow: UnitOfWork,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async createSessionBlock(
    actor: TimeTrialsActor,
    sessionId: string,
    input: CreateSessionBlockServiceInput,
  ): Promise<TimeTrialBlockSummaryView> {
    const session = await this.trainingFacade.getSessionContext(sessionId);
    if (!session) {
      throw TimetrialsErrors.trainingSessionNotFound();
    }

    await this.assertSessionWritePermission(actor, session);

    if (session.status === SessionStatus.CANCELLED) {
      throw TimetrialsErrors.sessionCancelled();
    }

    const testType = await this.testTypeRepo.findById(input.testTypeId);
    if (
      !testType ||
      (testType.organizationId !== null &&
        testType.organizationId !== session.organizationId)
    ) {
      throw TimetrialsErrors.referencedTestTypeNotFound();
    }

    const block = TimeTrialBlock.createForSession(
      {
        sessionId: session.id,
        testTypeId: testType.id,
        trackCondition: input.trackCondition,
        windCondition: input.windCondition,
        timingMethod: input.timingMethod,
        hasRivals: input.hasRivals,
        notes: input.notes,
        createdBy: actor.userId,
      },
      this.clock,
    );

    await this.blockRepo.save(block);
    return block.toSnapshot();
  }

  async recordBlockRound(
    actor: TimeTrialsActor,
    blockId: string,
    input: RecordBlockRoundServiceInput,
  ): Promise<TimeTrialRoundView> {
    const block = await this.blockRepo.findById(blockId);
    if (!block) {
      throw TimetrialsErrors.timeTrialBlockNotFound();
    }

    const session = await this.trainingFacade.getSessionContext(block.sessionId);
    if (!session) {
      throw TimetrialsErrors.trainingSessionNotFound();
    }

    const { isOrgStaff } = await this.assertSessionWritePermission(actor, session);

    if (session.status === SessionStatus.CANCELLED) {
      throw TimetrialsErrors.sessionCancelled();
    }

    await this.assertAthleteRecordingPermission(
      actor,
      session,
      input.athleteId,
      isOrgStaff,
    );

    const resolvedVisibility = this.resolveRoundVisibility(session, input.visibility);

    const duplicateExists = await this.roundRepo.existsByBlockAthleteAndRoundNumber(
      block.id,
      input.athleteId,
      input.roundNumber,
    );
    if (duplicateExists) {
      throw TimetrialsErrors.duplicateRoundNumber(input.roundNumber);
    }

    const bikeSnapshot = await this.equipmentFacade.buildBikeSnapshot({
      athleteId: input.athleteId,
      bikeSetupId: input.bikeSetupId ?? null,
      psiFront: input.psiFront,
      psiRear: input.psiRear,
    });

    const round = TimeTrialRound.recordOnlineRound(
      {
        blockId: block.id,
        athleteId: input.athleteId,
        roundNumber: input.roundNumber,
        timeMs: input.timeMs,
        reactionTimeMs: input.reactionTimeMs,
        restSeconds: input.restSeconds,
        splits: input.splits,
        bikeSetupId: bikeSnapshot.bikeSetupId,
        bikeSnapshot,
        visibility: resolvedVisibility,
        recordedAt: input.recordedAt,
        recordedBy: actor.userId,
      },
      this.clock,
    );

    await this.uow.run(async () => {
      await this.roundRepo.save(round);
    });

    const event: RoundRecordedEvent = {
      roundId: round.id,
      blockId: block.id,
      sessionId: session.id,
      organizationId: session.organizationId,
      trackId: session.trackId,
      testTypeId: block.testTypeId,
      athleteId: round.athleteId,
      timeMs: round.timeMs,
      visibility: round.visibility,
      recordedAt: round.recordedAt.toISOString(),
    };
    await this.eventEmitter.emitAsync(TIMETRIALS_EVENTS.ROUND_RECORDED, event);

    return round.toSnapshot();
  }

  private async assertSessionWritePermission(
    actor: TimeTrialsActor,
    session: SessionContext,
  ): Promise<{ isOrgStaff: boolean }> {
    if (session.organizationId === null) {
      if (session.createdBy !== actor.userId) {
        throw TimetrialsErrors.sessionWriteDenied();
      }
      return { isOrgStaff: false };
    }

    const isOrgStaff = await this.iamFacade.isStaffOf(
      actor.userId,
      session.organizationId,
    );
    if (isOrgStaff) {
      return { isOrgStaff: true };
    }

    if (actor.athleteProfileId !== null) {
      const isActiveAthlete = await this.iamFacade.isActiveAthleteOf(
        actor.athleteProfileId,
        session.organizationId,
      );
      if (isActiveAthlete) {
        return { isOrgStaff: false };
      }
    }

    throw TimetrialsErrors.sessionWriteDenied();
  }

  private async assertAthleteRecordingPermission(
    actor: TimeTrialsActor,
    session: SessionContext,
    targetAthleteId: string,
    isOrgStaff: boolean,
  ): Promise<void> {
    if (actor.athleteProfileId === targetAthleteId) {
      return;
    }

    if (session.organizationId !== null && isOrgStaff) {
      const isActiveMemberAthlete = await this.iamFacade.isActiveAthleteOf(
        targetAthleteId,
        session.organizationId,
      );
      if (isActiveMemberAthlete) {
        return;
      }
    }

    throw TimetrialsErrors.athleteRecordDenied();
  }

  private resolveRoundVisibility(
    session: SessionContext,
    requestedVisibility?: Visibility,
  ): Visibility {
    if (session.organizationId === null) {
      if (
        requestedVisibility !== undefined &&
        requestedVisibility !== Visibility.PRIVATE
      ) {
        throw TimetrialsErrors.autonomousRoundMustBePrivate();
      }
      return Visibility.PRIVATE;
    }

    return requestedVisibility ?? Visibility.ORGANIZATION;
  }
}
