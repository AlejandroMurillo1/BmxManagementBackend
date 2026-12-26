import { randomUUID } from 'node:crypto';
import type { TestTypeCategory } from '../enums/test-type-category.enum';
import { TimetrialsErrors } from '../errors/timetrials.errors';

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 80;
const MIN_DISTANCE_METERS = 1;
const MAX_DISTANCE_METERS = 2000;

export interface TestTypeProps {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly category: TestTypeCategory;
  readonly distanceMeters: number | null;
  readonly isSystemDefault: boolean;
}

export interface CreateOrganizationTestTypeInput {
  readonly organizationId: string;
  readonly name: string;
  readonly category: TestTypeCategory;
  readonly distanceMeters?: number | null;
}

export class TestType {
  private constructor(private readonly props: TestTypeProps) {}

  static createForOrganization(input: CreateOrganizationTestTypeInput): TestType {
    const validOrgId = input.organizationId.trim();
    if (validOrgId.length === 0) {
      throw TimetrialsErrors.invalidTestType(
        'organizationId',
        'organizationId cannot be blank for custom organization test types',
      );
    }

    const validName = input.name.trim();
    if (validName.length < MIN_NAME_LENGTH || validName.length > MAX_NAME_LENGTH) {
      throw TimetrialsErrors.invalidTestType(
        'name',
        `name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} non-blank characters`,
      );
    }

    const validDistance = TestType.validateDistanceMeters(input.distanceMeters ?? null);

    return new TestType({
      id: randomUUID(),
      organizationId: validOrgId,
      name: validName,
      category: input.category,
      distanceMeters: validDistance,
      isSystemDefault: false,
    });
  }

  static restore(props: TestTypeProps): TestType {
    return new TestType({ ...props });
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

  get category(): TestTypeCategory {
    return this.props.category;
  }

  get distanceMeters(): number | null {
    return this.props.distanceMeters;
  }

  get isSystemDefault(): boolean {
    return this.props.isSystemDefault;
  }

  isGlobal(): boolean {
    return this.props.organizationId === null;
  }

  toSnapshot(): TestTypeProps {
    return { ...this.props };
  }

  private static validateDistanceMeters(distanceMeters: number | null): number | null {
    if (distanceMeters === null) {
      return null;
    }
    if (
      !Number.isFinite(distanceMeters) ||
      !Number.isInteger(distanceMeters) ||
      distanceMeters < MIN_DISTANCE_METERS ||
      distanceMeters > MAX_DISTANCE_METERS
    ) {
      throw TimetrialsErrors.invalidTestType(
        'distanceMeters',
        `distanceMeters must be an integer between ${MIN_DISTANCE_METERS} and ${MAX_DISTANCE_METERS}`,
      );
    }
    return distanceMeters;
  }
}
