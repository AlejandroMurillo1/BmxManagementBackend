import { WheelClass } from '../enums/wheel-class.enum';
import { EquipmentErrors } from '../errors/equipment.errors';
import type { TireSnapshot } from '../value-objects/bike-snapshot';

export interface TireSpecProps {
  readonly id: string;
  readonly brand: string;
  readonly model: string;
  readonly sizeLabel: string;
  readonly effectiveCircumferenceMm: number;
  readonly effectiveDiameterIn: number;
  readonly isSystemDefault: boolean;
}

const SIZE_LABEL_PATTERN = /^(20|24) x \d\.\d{2}$/;

export class TireSpec {
  private constructor(private readonly props: TireSpecProps) {}

  static restore(props: TireSpecProps): TireSpec {
    const brand = props.brand.trim();
    if (brand.length === 0) {
      throw EquipmentErrors.invalidBikeSetup('brand', 'Tire brand cannot be blank');
    }

    const model = props.model.trim();
    if (model.length === 0) {
      throw EquipmentErrors.invalidBikeSetup('model', 'Tire model cannot be blank');
    }

    if (!SIZE_LABEL_PATTERN.test(props.sizeLabel)) {
      throw EquipmentErrors.invalidBikeSetup(
        'sizeLabel',
        'Tire sizeLabel must match BMX format "(20|24) x D.DD"',
      );
    }

    if (
      !Number.isFinite(props.effectiveCircumferenceMm) ||
      props.effectiveCircumferenceMm <= 0
    ) {
      throw EquipmentErrors.invalidBikeSetup(
        'effectiveCircumferenceMm',
        'effectiveCircumferenceMm must be a positive number',
      );
    }

    if (!Number.isFinite(props.effectiveDiameterIn) || props.effectiveDiameterIn <= 0) {
      throw EquipmentErrors.invalidBikeSetup(
        'effectiveDiameterIn',
        'effectiveDiameterIn must be a positive number',
      );
    }

    return new TireSpec({
      ...props,
      brand,
      model,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get brand(): string {
    return this.props.brand;
  }

  get model(): string {
    return this.props.model;
  }

  get sizeLabel(): string {
    return this.props.sizeLabel;
  }

  get effectiveCircumferenceMm(): number {
    return this.props.effectiveCircumferenceMm;
  }

  get effectiveDiameterIn(): number {
    return this.props.effectiveDiameterIn;
  }

  get isSystemDefault(): boolean {
    return this.props.isSystemDefault;
  }

  wheelSizeInches(): 20 | 24 {
    return this.props.sizeLabel.startsWith('20 ') ? 20 : 24;
  }

  isCompatibleWith(wheelClass: WheelClass): boolean {
    const expectedInches = wheelClass === WheelClass.CLASS_20 ? 20 : 24;
    return this.wheelSizeInches() === expectedInches;
  }

  toTireSnapshot(): TireSnapshot {
    return Object.freeze({
      id: this.props.id,
      brand: this.props.brand,
      model: this.props.model,
      sizeLabel: this.props.sizeLabel,
      effectiveCircumferenceMm: this.props.effectiveCircumferenceMm,
      effectiveDiameterIn: this.props.effectiveDiameterIn,
    });
  }

  toSnapshot(): TireSpecProps {
    return { ...this.props };
  }
}
