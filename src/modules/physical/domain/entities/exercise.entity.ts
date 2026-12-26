import { randomUUID } from 'node:crypto';
import type { ExerciseCategory } from '../enums/exercise-category.enum';
import { PhysicalErrors } from '../errors/physical.errors';

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 80;

export interface ExerciseProps {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly category: ExerciseCategory;
  readonly isSystemDefault: boolean;
}

export interface CreateOrganizationExerciseInput {
  readonly organizationId: string;
  readonly name: string;
  readonly category: ExerciseCategory;
}

export class Exercise {
  private constructor(private readonly props: ExerciseProps) {}

  static createForOrganization(input: CreateOrganizationExerciseInput): Exercise {
    const validOrgId = input.organizationId.trim();
    if (validOrgId.length === 0) {
      throw PhysicalErrors.invalidExercise(
        'organizationId',
        'organizationId cannot be blank for custom organization exercises',
      );
    }

    const validName = input.name.trim();
    if (validName.length < MIN_NAME_LENGTH || validName.length > MAX_NAME_LENGTH) {
      throw PhysicalErrors.invalidExercise(
        'name',
        `name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} non-blank characters`,
      );
    }

    return new Exercise({
      id: randomUUID(),
      organizationId: validOrgId,
      name: validName,
      category: input.category,
      isSystemDefault: false,
    });
  }

  static restore(props: ExerciseProps): Exercise {
    return new Exercise({ ...props });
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

  get category(): ExerciseCategory {
    return this.props.category;
  }

  get isSystemDefault(): boolean {
    return this.props.isSystemDefault;
  }

  isGlobal(): boolean {
    return this.props.organizationId === null;
  }

  toSnapshot(): ExerciseProps {
    return { ...this.props };
  }
}
