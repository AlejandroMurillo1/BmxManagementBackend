import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import { TrainingErrors } from '../errors/training.errors';

export interface TrainingCycleProps {
  id: string;
  organizationId: string | null;
  name: string;
  startDate: string;
  endDate: string;
  notes: string | null;
  createdBy: string;
  createdAt: Date;
}

export interface CreateTrainingCycleInput {
  organizationId: string | null;
  name: string;
  startDate: string;
  endDate: string;
  notes?: string | null;
  createdBy: string;
}

export interface UpdateTrainingCyclePatch {
  name?: string;
  startDate?: string;
  endDate?: string;
  notes?: string | null;
}

const MAX_CYCLE_NAME_LENGTH = 120;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export class TrainingCycle {
  private constructor(private props: TrainingCycleProps) {}

  static create(input: CreateTrainingCycleInput, clock: Clock): TrainingCycle {
    const createdBy = input.createdBy.trim();
    if (createdBy.length === 0) {
      throw TrainingErrors.invalidCycle('createdBy', 'createdBy cannot be blank');
    }

    const organizationId =
      input.organizationId !== null ? input.organizationId.trim() : null;

    const validated = TrainingCycle.validateMutableFields({
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      notes: input.notes ?? null,
    });

    const now = clock.now();
    return new TrainingCycle({
      id: randomUUID(),
      organizationId,
      ...validated,
      createdBy,
      createdAt: new Date(now.getTime()),
    });
  }

  static restore(props: TrainingCycleProps): TrainingCycle {
    return new TrainingCycle({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get organizationId(): string | null {
    return this.props.organizationId;
  }

  get name(): string {
    return this.props.name;
  }

  get startDate(): string {
    return this.props.startDate;
  }

  get endDate(): string {
    return this.props.endDate;
  }

  get notes(): string | null {
    return this.props.notes;
  }

  get createdBy(): string {
    return this.props.createdBy;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  isPersonal(): boolean {
    return this.props.organizationId === null;
  }

  update(patch: UpdateTrainingCyclePatch): void {
    const validated = TrainingCycle.validateMutableFields({
      name: patch.name !== undefined ? patch.name : this.props.name,
      startDate: patch.startDate !== undefined ? patch.startDate : this.props.startDate,
      endDate: patch.endDate !== undefined ? patch.endDate : this.props.endDate,
      notes: patch.notes !== undefined ? patch.notes : this.props.notes,
    });

    this.props = {
      ...this.props,
      ...validated,
    };
  }

  toSnapshot(): TrainingCycleProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
    };
  }

  private static validateMutableFields(candidate: {
    name: string;
    startDate: string;
    endDate: string;
    notes: string | null;
  }): { name: string; startDate: string; endDate: string; notes: string | null } {
    const name = candidate.name.trim();
    if (name.length === 0 || name.length > MAX_CYCLE_NAME_LENGTH) {
      throw TrainingErrors.invalidCycle(
        'name',
        `Cycle name must be between 1 and ${MAX_CYCLE_NAME_LENGTH} characters`,
      );
    }

    TrainingCycle.validateCalendarDate('startDate', candidate.startDate);
    TrainingCycle.validateCalendarDate('endDate', candidate.endDate);

    if (candidate.endDate < candidate.startDate) {
      throw TrainingErrors.invalidCycleDates();
    }

    const notes =
      candidate.notes === null || candidate.notes.trim().length === 0
        ? null
        : candidate.notes.trim();

    return {
      name,
      startDate: candidate.startDate,
      endDate: candidate.endDate,
      notes,
    };
  }

  private static validateCalendarDate(
    field: 'startDate' | 'endDate',
    value: string,
  ): void {
    const match = ISO_DATE_PATTERN.exec(value);
    if (!match) {
      throw TrainingErrors.invalidCycle(field, `${field} must follow YYYY-MM-DD format`);
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const utc = new Date(Date.UTC(year, month - 1, day));

    if (
      utc.getUTCFullYear() !== year ||
      utc.getUTCMonth() !== month - 1 ||
      utc.getUTCDate() !== day
    ) {
      throw TrainingErrors.invalidCycle(field, `${field} is not a valid calendar date`);
    }
  }
}
