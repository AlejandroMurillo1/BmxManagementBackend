import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import type { OrganizationType } from '../enums/organization-type.enum';
import { IamErrors } from '../errors/iam.errors';

export interface OrganizationProps {
  id: string;
  name: string;
  type: OrganizationType;
  city: string | null;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
}

export interface CreateOrganizationInput {
  name: string;
  type: OrganizationType;
  city?: string | null;
  createdBy: string;
}

function normalizeOrgName(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 120) {
    throw IamErrors.invalidName('Organization name must be between 2 and 120 characters');
  }
  return trimmed;
}

function normalizeCity(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > 100) {
    throw IamErrors.invalidName('city cannot exceed 100 characters');
  }
  return trimmed;
}

export class Organization {
  private constructor(private readonly props: OrganizationProps) {}

  static create(input: CreateOrganizationInput, clock: Clock): Organization {
    return new Organization({
      id: randomUUID(),
      name: normalizeOrgName(input.name),
      type: input.type,
      city: normalizeCity(input.city),
      isActive: true,
      createdBy: input.createdBy,
      createdAt: clock.now(),
    });
  }

  static restore(props: OrganizationProps): Organization {
    return new Organization({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get type(): OrganizationType {
    return this.props.type;
  }

  get city(): string | null {
    return this.props.city;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  get createdBy(): string {
    return this.props.createdBy;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  toSnapshot(): OrganizationProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
    };
  }
}
