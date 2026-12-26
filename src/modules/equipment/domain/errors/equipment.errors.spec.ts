import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';
import { WheelClass } from '../enums/wheel-class.enum';
import { EquipmentErrors } from './equipment.errors';

describe('EquipmentErrors catalog & WheelClass enum', () => {
  it('[EQ-ERR-01] should build every Equipment domain error with its exact class, code and details', () => {
    const table = [
      [EquipmentErrors.bikeSetupNotFound(), NotFoundError, 'BIKE_SETUP_NOT_FOUND'],
      [EquipmentErrors.bikeSetupNotOwned(), ForbiddenError, 'BIKE_SETUP_NOT_OWNED'],
      [EquipmentErrors.bikeSetupArchived(), ConflictError, 'BIKE_SETUP_ARCHIVED'],
      [
        EquipmentErrors.bikeSetupRequired(),
        BusinessRuleViolationError,
        'BIKE_SETUP_REQUIRED',
      ],
      [
        EquipmentErrors.tireSpecNotFound('rearTireId'),
        BusinessRuleViolationError,
        'TIRE_SPEC_NOT_FOUND',
      ],
      [
        EquipmentErrors.tireSpecNotFound(),
        BusinessRuleViolationError,
        'TIRE_SPEC_NOT_FOUND',
      ],
      [
        EquipmentErrors.tireWheelClassMismatch('Incompatible tire'),
        BusinessRuleViolationError,
        'TIRE_WHEEL_CLASS_MISMATCH',
      ],
      [
        EquipmentErrors.tireWheelClassMismatch(),
        BusinessRuleViolationError,
        'TIRE_WHEEL_CLASS_MISMATCH',
      ],
      [
        EquipmentErrors.invalidGearingInput('rearCogTeeth', 'rearCogTeeth must be > 0'),
        ValidationDomainError,
        'INVALID_GEARING_INPUT',
      ],
      [
        EquipmentErrors.invalidBikeSetup('name', 'name cannot be empty'),
        ValidationDomainError,
        'INVALID_BIKE_SETUP',
      ],
    ] as const;

    for (const [error, expectedClass, expectedCode] of table) {
      expect(error).toBeInstanceOf(expectedClass);
      expect(error.code).toBe(expectedCode);
    }

    expect(
      EquipmentErrors.invalidGearingInput('rearCogTeeth', 'must be > 0').details,
    ).toEqual({ field: 'rearCogTeeth' });
    expect(EquipmentErrors.tireSpecNotFound('frontTireId').details).toEqual({
      field: 'frontTireId',
    });
    expect(EquipmentErrors.tireSpecNotFound().details).toBeUndefined();
    expect(EquipmentErrors.invalidBikeSetup('name', 'invalid').details).toEqual({
      field: 'name',
    });

    expect(WheelClass.CLASS_20).toBe('CLASS_20');
    expect(WheelClass.CRUISER_24).toBe('CRUISER_24');
  });
});
