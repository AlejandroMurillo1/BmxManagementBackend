import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/domain/clock';
import type { WheelClass } from '../enums/wheel-class.enum';
import { EquipmentErrors } from '../errors/equipment.errors';
import type { TireSpec } from './tire-spec.entity';

export interface BikeSetupProps {
  id: string;
  athleteId: string;
  name: string;
  wheelClass: WheelClass;
  frame: string | null;
  frameSize: string | null;
  handlebar: string | null;
  handlebarRiseIn: number | null;
  crankLengthMm: number;
  chainringTeeth: number;
  rearCogTeeth: number;
  rearTireId: string;
  frontTireId: string | null;
  defaultPsiFront: number | null;
  defaultPsiRear: number | null;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBikeSetupInput {
  athleteId: string;
  name: string;
  wheelClass: WheelClass;
  frame?: string | null;
  frameSize?: string | null;
  handlebar?: string | null;
  handlebarRiseIn?: number | null;
  crankLengthMm: number;
  chainringTeeth: number;
  rearCogTeeth: number;
  defaultPsiFront?: number | null;
  defaultPsiRear?: number | null;
}

export interface UpdateBikeSetupPatch {
  name?: string;
  wheelClass?: WheelClass;
  frame?: string | null;
  frameSize?: string | null;
  handlebar?: string | null;
  handlebarRiseIn?: number | null;
  crankLengthMm?: number;
  chainringTeeth?: number;
  rearCogTeeth?: number;
  defaultPsiFront?: number | null;
  defaultPsiRear?: number | null;
}

const MAX_NAME_LENGTH = 80;
const MAX_COMPONENT_NAME_LENGTH = 80;
const MAX_FRAME_SIZE_LENGTH = 20;
const MIN_HANDLEBAR_RISE_IN = 0;
const MAX_HANDLEBAR_RISE_IN = 15;

interface ValidatedMechanicalFields {
  name: string;
  wheelClass: WheelClass;
  frame: string | null;
  frameSize: string | null;
  handlebar: string | null;
  handlebarRiseIn: number | null;
  crankLengthMm: number;
  chainringTeeth: number;
  rearCogTeeth: number;
  rearTireId: string;
  frontTireId: string | null;
  defaultPsiFront: number | null;
  defaultPsiRear: number | null;
}

export class BikeSetup {
  private constructor(private props: BikeSetupProps) {}

  static create(
    input: CreateBikeSetupInput,
    rearTire: TireSpec,
    frontTire: TireSpec | null,
    clock: Clock,
  ): BikeSetup {
    const athleteId = input.athleteId.trim();
    if (athleteId.length === 0) {
      throw EquipmentErrors.invalidBikeSetup('athleteId', 'athleteId cannot be blank');
    }

    const validated = BikeSetup.validateMechanicalFields(
      {
        name: input.name,
        wheelClass: input.wheelClass,
        frame: input.frame ?? null,
        frameSize: input.frameSize ?? null,
        handlebar: input.handlebar ?? null,
        handlebarRiseIn: input.handlebarRiseIn ?? null,
        crankLengthMm: input.crankLengthMm,
        chainringTeeth: input.chainringTeeth,
        rearCogTeeth: input.rearCogTeeth,
        defaultPsiFront: input.defaultPsiFront ?? null,
        defaultPsiRear: input.defaultPsiRear ?? null,
      },
      rearTire,
      frontTire,
    );

    const now = clock.now();
    return new BikeSetup({
      id: randomUUID(),
      athleteId,
      ...validated,
      isPrimary: false,
      isActive: true,
      createdAt: new Date(now.getTime()),
      updatedAt: new Date(now.getTime()),
    });
  }

  static restore(props: BikeSetupProps): BikeSetup {
    if (props.isPrimary && !props.isActive) {
      throw EquipmentErrors.invalidBikeSetup(
        'isPrimary',
        'Archived bike setup cannot be marked primary',
      );
    }

    return new BikeSetup({
      ...props,
      createdAt: new Date(props.createdAt.getTime()),
      updatedAt: new Date(props.updatedAt.getTime()),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get athleteId(): string {
    return this.props.athleteId;
  }

  get name(): string {
    return this.props.name;
  }

  get wheelClass(): WheelClass {
    return this.props.wheelClass;
  }

  get frame(): string | null {
    return this.props.frame;
  }

  get frameSize(): string | null {
    return this.props.frameSize;
  }

  get handlebar(): string | null {
    return this.props.handlebar;
  }

  get handlebarRiseIn(): number | null {
    return this.props.handlebarRiseIn;
  }

  get crankLengthMm(): number {
    return this.props.crankLengthMm;
  }

  get chainringTeeth(): number {
    return this.props.chainringTeeth;
  }

  get rearCogTeeth(): number {
    return this.props.rearCogTeeth;
  }

  get rearTireId(): string {
    return this.props.rearTireId;
  }

  get frontTireId(): string | null {
    return this.props.frontTireId;
  }

  get defaultPsiFront(): number | null {
    return this.props.defaultPsiFront;
  }

  get defaultPsiRear(): number | null {
    return this.props.defaultPsiRear;
  }

  get isPrimary(): boolean {
    return this.props.isPrimary;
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

  update(
    patch: UpdateBikeSetupPatch,
    rearTire: TireSpec,
    frontTire: TireSpec | null,
    clock: Clock,
  ): void {
    this.ensureActive();

    const validated = BikeSetup.validateMechanicalFields(
      {
        name: patch.name !== undefined ? patch.name : this.props.name,
        wheelClass: patch.wheelClass !== undefined ? patch.wheelClass : this.props.wheelClass,
        frame: patch.frame !== undefined ? patch.frame : this.props.frame,
        frameSize: patch.frameSize !== undefined ? patch.frameSize : this.props.frameSize,
        handlebar: patch.handlebar !== undefined ? patch.handlebar : this.props.handlebar,
        handlebarRiseIn:
          patch.handlebarRiseIn !== undefined
            ? patch.handlebarRiseIn
            : this.props.handlebarRiseIn,
        crankLengthMm:
          patch.crankLengthMm !== undefined ? patch.crankLengthMm : this.props.crankLengthMm,
        chainringTeeth:
          patch.chainringTeeth !== undefined ? patch.chainringTeeth : this.props.chainringTeeth,
        rearCogTeeth:
          patch.rearCogTeeth !== undefined ? patch.rearCogTeeth : this.props.rearCogTeeth,
        defaultPsiFront:
          patch.defaultPsiFront !== undefined
            ? patch.defaultPsiFront
            : this.props.defaultPsiFront,
        defaultPsiRear:
          patch.defaultPsiRear !== undefined ? patch.defaultPsiRear : this.props.defaultPsiRear,
      },
      rearTire,
      frontTire,
    );

    this.props = {
      ...this.props,
      ...validated,
      updatedAt: new Date(clock.now().getTime()),
    };
  }

  markPrimary(clock: Clock): void {
    this.ensureActive();
    this.props = {
      ...this.props,
      isPrimary: true,
      updatedAt: new Date(clock.now().getTime()),
    };
  }

  unmarkPrimary(clock: Clock): void {
    this.props = {
      ...this.props,
      isPrimary: false,
      updatedAt: new Date(clock.now().getTime()),
    };
  }

  archive(clock: Clock): void {
    this.props = {
      ...this.props,
      isActive: false,
      isPrimary: false,
      updatedAt: new Date(clock.now().getTime()),
    };
  }

  toSnapshot(): BikeSetupProps {
    return {
      ...this.props,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  private ensureActive(): void {
    if (!this.props.isActive) {
      throw EquipmentErrors.bikeSetupArchived();
    }
  }

  private static validateMechanicalFields(
    candidate: Omit<ValidatedMechanicalFields, 'rearTireId' | 'frontTireId'>,
    rearTire: TireSpec,
    frontTire: TireSpec | null,
  ): ValidatedMechanicalFields {
    const name = candidate.name.trim();
    if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
      throw EquipmentErrors.invalidBikeSetup(
        'name',
        `Bike setup name must be between 1 and ${MAX_NAME_LENGTH} characters`,
      );
    }

    const frame = BikeSetup.normalizeOptionalText(
      'frame',
      candidate.frame,
      MAX_COMPONENT_NAME_LENGTH,
    );
    const frameSize = BikeSetup.normalizeOptionalText(
      'frameSize',
      candidate.frameSize,
      MAX_FRAME_SIZE_LENGTH,
    );
    const handlebar = BikeSetup.normalizeOptionalText(
      'handlebar',
      candidate.handlebar,
      MAX_COMPONENT_NAME_LENGTH,
    );

    if (candidate.handlebarRiseIn !== null) {
      if (
        !Number.isFinite(candidate.handlebarRiseIn) ||
        candidate.handlebarRiseIn < MIN_HANDLEBAR_RISE_IN ||
        candidate.handlebarRiseIn > MAX_HANDLEBAR_RISE_IN
      ) {
        throw EquipmentErrors.invalidBikeSetup(
          'handlebarRiseIn',
          `handlebarRiseIn must be between ${MIN_HANDLEBAR_RISE_IN} and ${MAX_HANDLEBAR_RISE_IN}`,
        );
      }
    }

    if (!Number.isFinite(candidate.crankLengthMm) || candidate.crankLengthMm <= 0) {
      throw EquipmentErrors.invalidBikeSetup(
        'crankLengthMm',
        'crankLengthMm must be a positive number',
      );
    }

    if (
      !Number.isFinite(candidate.chainringTeeth) ||
      !Number.isInteger(candidate.chainringTeeth) ||
      candidate.chainringTeeth <= 0
    ) {
      throw EquipmentErrors.invalidBikeSetup(
        'chainringTeeth',
        'chainringTeeth must be a positive integer',
      );
    }

    if (
      !Number.isFinite(candidate.rearCogTeeth) ||
      !Number.isInteger(candidate.rearCogTeeth) ||
      candidate.rearCogTeeth <= 0
    ) {
      throw EquipmentErrors.invalidBikeSetup(
        'rearCogTeeth',
        'rearCogTeeth must be a positive integer',
      );
    }

    BikeSetup.validateOptionalPositiveNumber('defaultPsiFront', candidate.defaultPsiFront);
    BikeSetup.validateOptionalPositiveNumber('defaultPsiRear', candidate.defaultPsiRear);

    if (!rearTire.isCompatibleWith(candidate.wheelClass)) {
      throw EquipmentErrors.tireWheelClassMismatch(
        `Rear tire (${rearTire.sizeLabel}) is incompatible with wheel class ${candidate.wheelClass}`,
      );
    }

    if (frontTire !== null && !frontTire.isCompatibleWith(candidate.wheelClass)) {
      throw EquipmentErrors.tireWheelClassMismatch(
        `Front tire (${frontTire.sizeLabel}) is incompatible with wheel class ${candidate.wheelClass}`,
      );
    }

    return {
      name,
      wheelClass: candidate.wheelClass,
      frame,
      frameSize,
      handlebar,
      handlebarRiseIn: candidate.handlebarRiseIn,
      crankLengthMm: candidate.crankLengthMm,
      chainringTeeth: candidate.chainringTeeth,
      rearCogTeeth: candidate.rearCogTeeth,
      rearTireId: rearTire.id,
      frontTireId: frontTire ? frontTire.id : null,
      defaultPsiFront: candidate.defaultPsiFront,
      defaultPsiRear: candidate.defaultPsiRear,
    };
  }

  private static normalizeOptionalText(
    field: string,
    value: string | null,
    maxLength: number,
  ): string | null {
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (trimmed.length > maxLength) {
      throw EquipmentErrors.invalidBikeSetup(
        field,
        `${field} must be at most ${maxLength} characters`,
      );
    }
    return trimmed;
  }

  private static validateOptionalPositiveNumber(
    field: string,
    value: number | null,
  ): void {
    if (value === null) {
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      throw EquipmentErrors.invalidBikeSetup(field, `${field} must be a positive number`);
    }
  }
}
