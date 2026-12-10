import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import { IamErrors } from '../errors/iam.errors';

export interface UserProps {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
}

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeAndValidateEmail(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length > 254 || !SIMPLE_EMAIL_PATTERN.test(normalized)) {
    throw IamErrors.invalidEmail('Email must be a valid address up to 254 characters');
  }
  return normalized;
}

function normalizePersonName(raw: string, fieldLabel: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < 1 || trimmed.length > 100) {
    throw IamErrors.invalidName(`${fieldLabel} must be between 1 and 100 characters`);
  }
  return trimmed;
}

export class User {
  private constructor(private readonly props: UserProps) {}

  static create(input: CreateUserInput, clock: Clock): User {
    const now = clock.now();
    return new User({
      id: randomUUID(),
      email: normalizeAndValidateEmail(input.email),
      passwordHash: input.passwordHash,
      firstName: normalizePersonName(input.firstName, 'firstName'),
      lastName: normalizePersonName(input.lastName, 'lastName'),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: UserProps): User {
    return new User({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
      updatedAt: new Date(props.updatedAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get email(): string {
    return this.props.email;
  }

  get passwordHash(): string {
    return this.props.passwordHash;
  }

  get firstName(): string {
    return this.props.firstName;
  }

  get lastName(): string {
    return this.props.lastName;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  get updatedAt(): Date {
    return new Date(this.props.updatedAt.getTime());
  }

  deactivate(clock: Clock): void {
    this.props.isActive = false;
    this.props.updatedAt = clock.now();
  }

  toSnapshot(): UserProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
