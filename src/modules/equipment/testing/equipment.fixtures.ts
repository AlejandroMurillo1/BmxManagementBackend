import { BikeSetup, type BikeSetupProps } from '../domain/entities/bike-setup.entity';
import { TireSpec, type TireSpecProps } from '../domain/entities/tire-spec.entity';
import { WheelClass } from '../domain/enums/wheel-class.enum';

const DEFAULT_DATE = new Date('2026-02-15T12:00:00.000Z');

export function aTireSpec(overrides: Partial<TireSpecProps> = {}): TireSpec {
  return TireSpec.restore({
    id: '10000000-0000-4000-8000-000000000006',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
    isSystemDefault: true,
    ...overrides,
  });
}

export function aTireSpec24(overrides: Partial<TireSpecProps> = {}): TireSpec {
  return TireSpec.restore({
    id: '10000000-0000-4000-8000-000000000008',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '24 x 1.75',
    effectiveCircumferenceMm: 1872.08,
    effectiveDiameterIn: 23.46,
    isSystemDefault: true,
    ...overrides,
  });
}

export function aBikeSetup(overrides: Partial<BikeSetupProps> = {}): BikeSetup {
  return BikeSetup.restore({
    id: '20000000-0000-4000-8000-000000000001',
    athleteId: '550e8400-e29b-41d4-a716-446655440010',
    name: 'Meybo Holeshot Pro',
    wheelClass: WheelClass.CLASS_20,
    frame: 'Meybo HSX Carbon',
    frameSize: 'Pro XXL',
    handlebar: 'Box One Carbon',
    handlebarRiseIn: 8.25,
    crankLengthMm: 175,
    chainringTeeth: 44,
    rearCogTeeth: 16,
    rearTireId: '10000000-0000-4000-8000-000000000006',
    frontTireId: '10000000-0000-4000-8000-000000000007',
    defaultPsiFront: 85,
    defaultPsiRear: 90,
    isPrimary: true,
    isActive: true,
    createdAt: DEFAULT_DATE,
    updatedAt: DEFAULT_DATE,
    ...overrides,
  });
}
