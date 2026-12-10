import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import type { Gender } from '../enums/gender.enum';
import { IamErrors } from '../errors/iam.errors';

export interface AthleteProfileProps {
  id: string;
  userId: string;
  birthDate: string | null;
  gender: Gender | null;
  category: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAthleteProfileInput {
  userId: string;
  birthDate?: string | null;
  gender?: Gender | null;
  category?: string | null;
}

export interface UpdateAthleteProfilePatch {
  birthDate?: string | null;
  gender?: Gender | null;
  category?: string | null;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function validateBirthDate(birthDate: string | null | undefined, now: Date): string | null {
  if (birthDate === null || birthDate === undefined) {
    return null;
  }
  const match = ISO_DATE_PATTERN.exec(birthDate);
  if (!match) {
    throw IamErrors.invalidBirthDate('birthDate must follow YYYY-MM-DD format');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw IamErrors.invalidBirthDate('birthDate is not a valid calendar date');
  }
  if (birthDate < '1900-01-01') {
    throw IamErrors.invalidBirthDate('birthDate cannot be earlier than 1900-01-01');
  }
  const todayIso = now.toISOString().slice(0, 10);
  if (birthDate > todayIso) {
    throw IamErrors.invalidBirthDate('birthDate cannot be in the future');
  }
  return birthDate;
}

function normalizeCategory(category: string | null | undefined): string | null {
  if (category === null || category === undefined) {
    return null;
  }
  const trimmed = category.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > 50) {
    throw IamErrors.invalidName('category cannot exceed 50 characters');
  }
  return trimmed;
}

export class AthleteProfile {
  private constructor(private readonly props: AthleteProfileProps) {}

  static create(input: CreateAthleteProfileInput, clock: Clock): AthleteProfile {
    const now = clock.now();
    return new AthleteProfile({
      id: randomUUID(),
      userId: input.userId,
      birthDate: validateBirthDate(input.birthDate, now),
      gender: input.gender ?? null,
      category: normalizeCategory(input.category),
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: AthleteProfileProps): AthleteProfile {
    return new AthleteProfile({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
      updatedAt: new Date(props.updatedAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get userId(): string {
    return this.props.userId;
  }

  get birthDate(): string | null {
    return this.props.birthDate;
  }

  get gender(): Gender | null {
    return this.props.gender;
  }

  get category(): string | null {
    return this.props.category;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  get updatedAt(): Date {
    return new Date(this.props.updatedAt.getTime());
  }

  update(patch: UpdateAthleteProfilePatch, clock: Clock): void {
    const now = clock.now();
    if ('birthDate' in patch) {
      this.props.birthDate = validateBirthDate(patch.birthDate, now);
    }
    if ('gender' in patch) {
      this.props.gender = patch.gender ?? null;
    }
    if ('category' in patch) {
      this.props.category = normalizeCategory(patch.category);
    }
    this.props.updatedAt = now;
  }

  toSnapshot(): AthleteProfileProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
