import { Inject, Injectable } from '@nestjs/common';
import type { Paginated } from '../../../../shared/application/paginated';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { type AthleteReadScope, IamFacade } from '../../../iam';
import type { Exercise } from '../../domain/entities/exercise.entity';
import { OneRmRecord } from '../../domain/entities/one-rm-record.entity';
import type { MeasurementMethod } from '../../domain/enums/measurement-method.enum';
import { PhysicalErrors } from '../../domain/errors/physical.errors';
import {
  BODY_MEASUREMENT_REPOSITORY,
  type BodyMeasurementRepository,
} from '../../domain/repositories/body-measurement.repository.interface';
import {
  EXERCISE_REPOSITORY,
  type ExerciseRepository,
} from '../../domain/repositories/exercise.repository.interface';
import {
  type ListAthleteOneRmFilter,
  ONE_RM_RECORD_REPOSITORY,
  type OneRmRecordRepository,
} from '../../domain/repositories/one-rm-record.repository.interface';
import { RelativeStrengthCalculatorService } from '../../domain/services/relative-strength-calculator.service';
import type { LatestOneRmSummary, PhysicalActor } from '../physical.facade.types';
import type { OneRmView } from '../views/one-rm.view';

export interface RecordStrengthTestServiceInput {
  readonly exerciseId: string;
  readonly weightKg: number;
  readonly measurementMethod: MeasurementMethod;
  readonly recordedAt: string;
  readonly notes?: string | null;
}

export interface ListAthleteOneRmsServiceQuery {
  readonly exerciseId?: string;
  readonly from?: string;
  readonly to?: string;
  readonly verifiedOnly?: boolean;
  readonly limit: number;
  readonly offset: number;
}

@Injectable()
export class OneRmService {
  constructor(
    @Inject(ONE_RM_RECORD_REPOSITORY)
    private readonly oneRmRepo: OneRmRecordRepository,
    @Inject(EXERCISE_REPOSITORY)
    private readonly exerciseRepo: ExerciseRepository,
    @Inject(BODY_MEASUREMENT_REPOSITORY)
    private readonly bodyMeasurementRepo: BodyMeasurementRepository,
    private readonly relativeStrengthCalculator: RelativeStrengthCalculatorService,
    private readonly iamFacade: IamFacade,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async recordStrengthTest(
    actor: PhysicalActor,
    athleteId: string,
    input: RecordStrengthTestServiceInput,
  ): Promise<OneRmView> {
    const canManage = await this.iamFacade.canManageAthlete(actor.userId, athleteId);
    if (!canManage) {
      throw PhysicalErrors.athleteAccessDenied();
    }

    const exercise = await this.requireAccessibleExerciseForAthlete(
      input.exerciseId,
      athleteId,
    );

    const isSelfRecord =
      actor.athleteProfileId !== null && actor.athleteProfileId === athleteId;
    const isVerified = isSelfRecord
      ? false
      : await this.iamFacade.isStaffOfAthlete(actor.userId, athleteId);

    const record = OneRmRecord.recordStrengthTest(
      {
        athleteId,
        exerciseId: exercise.id,
        weightKg: input.weightKg,
        measurementMethod: input.measurementMethod,
        isVerified,
        recordedAt: input.recordedAt,
        recordedBy: actor.userId,
        notes: input.notes,
      },
      this.clock,
    );

    await this.oneRmRepo.save(record);

    const latestBody = await this.bodyMeasurementRepo.findLatestOnOrBefore(
      athleteId,
      record.recordedAt,
    );
    const relativeStrengthRatio =
      this.relativeStrengthCalculator.computeRelativeStrength(
        record.weightKg,
        latestBody?.weightKg ?? null,
      );

    return {
      ...record.toSnapshot(),
      exerciseName: exercise.name,
      relativeStrengthRatio,
    };
  }

  async listAthleteOneRms(
    athleteId: string,
    readScope: AthleteReadScope,
    query: ListAthleteOneRmsServiceQuery,
  ): Promise<Paginated<OneRmView>> {
    if (readScope.kind === 'NONE') {
      throw PhysicalErrors.athleteAccessDenied();
    }

    if (
      query.from !== undefined &&
      query.to !== undefined &&
      query.from > query.to
    ) {
      throw PhysicalErrors.invalidDateRange();
    }

    const filter: ListAthleteOneRmFilter = {
      ...(query.exerciseId !== undefined ? { exerciseId: query.exerciseId } : {}),
      ...(query.from !== undefined ? { from: query.from } : {}),
      ...(query.to !== undefined ? { to: query.to } : {}),
      ...(query.verifiedOnly !== undefined
        ? { verifiedOnly: query.verifiedOnly }
        : {}),
    };

    const { items, total } = await this.oneRmRepo.listByAthlete(athleteId, filter, {
      limit: query.limit,
      offset: query.offset,
    });

    if (items.length === 0) {
      return {
        items: [],
        total,
        limit: query.limit,
        offset: query.offset,
      };
    }

    const enrichedItems = await this.enrichRecordsWithExerciseAndRelativeStrength(
      athleteId,
      items,
    );

    return {
      items: enrichedItems,
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async getLatestOneRmsForAthlete(athleteId: string): Promise<LatestOneRmSummary[]> {
    const latestRecords = await this.oneRmRepo.findLatestPerExercise(athleteId);
    if (latestRecords.length === 0) {
      return [];
    }

    const enriched = await this.enrichRecordsWithExerciseAndRelativeStrength(
      athleteId,
      latestRecords,
    );

    return enriched
      .map((item) => ({
        exerciseId: item.exerciseId,
        exerciseName: item.exerciseName,
        weightKg: item.weightKg,
        relativeStrengthRatio: item.relativeStrengthRatio,
        isVerified: item.isVerified,
        recordedAt: item.recordedAt,
      }))
      .sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
  }

  computeRelativeStrength(
    oneRmWeightKg: number,
    bodyWeightKg: number | null,
  ): number | null {
    return this.relativeStrengthCalculator.computeRelativeStrength(
      oneRmWeightKg,
      bodyWeightKg,
    );
  }

  private async requireAccessibleExerciseForAthlete(
    exerciseId: string,
    athleteId: string,
  ): Promise<Exercise> {
    const exercise = await this.exerciseRepo.findById(exerciseId);
    if (!exercise) {
      throw PhysicalErrors.exerciseNotFound();
    }

    if (exercise.organizationId !== null) {
      const belongsToExerciseOrg = await this.iamFacade.isActiveAthleteOf(
        athleteId,
        exercise.organizationId,
      );
      if (!belongsToExerciseOrg) {
        throw PhysicalErrors.exerciseNotFound();
      }
    }

    return exercise;
  }

  private async enrichRecordsWithExerciseAndRelativeStrength(
    athleteId: string,
    records: readonly OneRmRecord[],
  ): Promise<OneRmView[]> {
    const uniqueExerciseIds = Array.from(new Set(records.map((r) => r.exerciseId)));
    const uniqueDates = Array.from(new Set(records.map((r) => r.recordedAt)));

    const [exercises, bodyEntries] = await Promise.all([
      this.exerciseRepo.findByIds(uniqueExerciseIds),
      Promise.all(
        uniqueDates.map(async (date) => {
          const measurement = await this.bodyMeasurementRepo.findLatestOnOrBefore(
            athleteId,
            date,
          );
          return [date, measurement?.weightKg ?? null] as const;
        }),
      ),
    ]);

    const exerciseNameById = new Map(exercises.map((ex) => [ex.id, ex.name]));
    const bodyWeightByDate = new Map<string, number | null>(bodyEntries);

    return records.map((record) => {
      const exerciseName = exerciseNameById.get(record.exerciseId);
      if (exerciseName === undefined) {
        throw PhysicalErrors.exerciseNotFound();
      }
      const effectiveBodyWeight = bodyWeightByDate.get(record.recordedAt) ?? null;

      return {
        ...record.toSnapshot(),
        exerciseName,
        relativeStrengthRatio: this.relativeStrengthCalculator.computeRelativeStrength(
          record.weightKg,
          effectiveBodyWeight,
        ),
      };
    });
  }
}
