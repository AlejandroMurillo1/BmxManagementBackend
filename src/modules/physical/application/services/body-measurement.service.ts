import { Inject, Injectable } from '@nestjs/common';
import type { Paginated } from '../../../../shared/application/paginated';
import { CLOCK, type Clock } from '../../../../shared/domain/clock';
import { type AthleteReadScope, IamFacade } from '../../../iam';
import {
  BodyMeasurement,
  type ExtraMetricPrimitive,
} from '../../domain/entities/body-measurement.entity';
import { PhysicalErrors } from '../../domain/errors/physical.errors';
import {
  BODY_MEASUREMENT_REPOSITORY,
  type BodyMeasurementRepository,
  type ListAthleteBodyMeasurementsFilter,
} from '../../domain/repositories/body-measurement.repository.interface';
import type {
  LatestBodyWeightSummary,
  PhysicalActor,
} from '../physical.facade.types';
import type { BodyMeasurementView } from '../views/body-measurement.view';

export interface RecordBodyMeasurementServiceInput {
  readonly weightKg: number;
  readonly heightCm?: number | null;
  readonly bodyFatPct?: number | null;
  readonly extraMetrics?: Record<string, ExtraMetricPrimitive> | null;
  readonly recordedAt: string;
}

export interface ListAthleteBodyMeasurementsServiceQuery {
  readonly from?: string;
  readonly to?: string;
  readonly limit: number;
  readonly offset: number;
}

@Injectable()
export class BodyMeasurementService {
  constructor(
    @Inject(BODY_MEASUREMENT_REPOSITORY)
    private readonly bodyMeasurementRepo: BodyMeasurementRepository,
    private readonly iamFacade: IamFacade,
    @Inject(CLOCK)
    private readonly clock: Clock,
  ) {}

  async recordBodyMeasurement(
    actor: PhysicalActor,
    athleteId: string,
    input: RecordBodyMeasurementServiceInput,
  ): Promise<BodyMeasurementView> {
    const canManage = await this.iamFacade.canManageAthlete(actor.userId, athleteId);
    if (!canManage) {
      throw PhysicalErrors.athleteAccessDenied();
    }

    const measurement = BodyMeasurement.recordMeasurement(
      {
        athleteId,
        weightKg: input.weightKg,
        heightCm: input.heightCm,
        bodyFatPct: input.bodyFatPct,
        extraMetrics: input.extraMetrics,
        recordedAt: input.recordedAt,
        recordedBy: actor.userId,
      },
      this.clock,
    );

    await this.bodyMeasurementRepo.save(measurement);
    return measurement.toSnapshot();
  }

  async listAthleteBodyMeasurements(
    athleteId: string,
    readScope: AthleteReadScope,
    query: ListAthleteBodyMeasurementsServiceQuery,
  ): Promise<Paginated<BodyMeasurementView>> {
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

    const filter: ListAthleteBodyMeasurementsFilter = {
      ...(query.from !== undefined ? { from: query.from } : {}),
      ...(query.to !== undefined ? { to: query.to } : {}),
    };

    const { items, total } = await this.bodyMeasurementRepo.listByAthlete(
      athleteId,
      filter,
      { limit: query.limit, offset: query.offset },
    );

    return {
      items: items.map((m) => m.toSnapshot()),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async findLatestBodyWeightSummary(
    athleteId: string,
    onOrBeforeDate?: string,
  ): Promise<LatestBodyWeightSummary | null> {
    const targetDate = onOrBeforeDate ?? this.clock.now().toISOString().slice(0, 10);
    const latest = await this.bodyMeasurementRepo.findLatestOnOrBefore(
      athleteId,
      targetDate,
    );
    return latest
      ? { weightKg: latest.weightKg, recordedAt: latest.recordedAt }
      : null;
  }
}
