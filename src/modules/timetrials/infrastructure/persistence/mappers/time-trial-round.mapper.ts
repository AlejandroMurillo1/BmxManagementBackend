import { TimeTrialRound } from '../../../domain/entities/time-trial-round.entity';
import { TimeTrialRoundOrmEntity } from '../entities/time-trial-round.orm-entity';

export const TimeTrialRoundMapper = {
  toDomain(orm: TimeTrialRoundOrmEntity): TimeTrialRound {
    return TimeTrialRound.restore({
      id: orm.id,
      blockId: orm.blockId,
      athleteId: orm.athleteId,
      roundNumber: orm.roundNumber,
      timeMs: orm.timeMs,
      reactionTimeMs: orm.reactionTimeMs,
      restSeconds: orm.restSeconds,
      splits: orm.splits ? orm.splits.map((s) => ({ ...s })) : null,
      bikeSetupId: orm.bikeSetupId,
      bikeSnapshot: orm.bikeSnapshot,
      isValid: orm.isValid,
      invalidationReason: orm.invalidationReason,
      visibility: orm.visibility,
      recordedAt: orm.recordedAt,
      recordedBy: orm.recordedBy,
    });
  },

  toOrm(domain: TimeTrialRound): TimeTrialRoundOrmEntity {
    const snap = domain.toSnapshot();
    const orm = new TimeTrialRoundOrmEntity();
    orm.id = snap.id;
    orm.blockId = snap.blockId;
    orm.athleteId = snap.athleteId;
    orm.roundNumber = snap.roundNumber;
    orm.timeMs = snap.timeMs;
    orm.reactionTimeMs = snap.reactionTimeMs;
    orm.restSeconds = snap.restSeconds;
    orm.splits = snap.splits ? snap.splits.map((s) => ({ ...s })) : null;
    orm.bikeSetupId = snap.bikeSetupId;
    orm.bikeSnapshot = snap.bikeSnapshot;
    orm.isValid = snap.isValid;
    orm.invalidationReason = snap.invalidationReason;
    orm.visibility = snap.visibility;
    orm.recordedAt = snap.recordedAt;
    orm.recordedBy = snap.recordedBy;
    return orm;
  },
} as const;
