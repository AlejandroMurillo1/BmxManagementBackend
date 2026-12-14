export interface TireSpecView {
  readonly id: string;
  readonly brand: string;
  readonly model: string;
  readonly sizeLabel: string;
  readonly effectiveCircumferenceMm: number;
  readonly effectiveDiameterIn: number;
  readonly isSystemDefault: boolean;
}
