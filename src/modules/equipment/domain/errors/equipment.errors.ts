import {
  BusinessRuleViolationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationDomainError,
} from '../../../../shared/domain/errors/domain-error';

export const EquipmentErrors = {
  bikeSetupNotFound: () =>
    new NotFoundError('BIKE_SETUP_NOT_FOUND', 'Bike setup was not found'),
  bikeSetupNotOwned: () =>
    new ForbiddenError(
      'BIKE_SETUP_NOT_OWNED',
      'Bike setup does not belong to the target athlete',
    ),
  bikeSetupArchived: () =>
    new ConflictError(
      'BIKE_SETUP_ARCHIVED',
      'Archived bike setup cannot be modified or marked primary',
    ),
  bikeSetupRequired: () =>
    new BusinessRuleViolationError(
      'BIKE_SETUP_REQUIRED',
      'A bike setup ID or an active primary bike setup is required',
    ),
  tireSpecNotFound: (field?: string) =>
    new BusinessRuleViolationError(
      'TIRE_SPEC_NOT_FOUND',
      'Referenced tire specification was not found',
      field ? { field } : undefined,
    ),
  tireWheelClassMismatch: (
    message = 'Tire wheel size does not match bike wheel class',
  ) => new BusinessRuleViolationError('TIRE_WHEEL_CLASS_MISMATCH', message),
  invalidGearingInput: (field: string, message: string) =>
    new ValidationDomainError('INVALID_GEARING_INPUT', message, { field }),
  invalidBikeSetup: (field: string, message: string) =>
    new ValidationDomainError('INVALID_BIKE_SETUP', message, { field }),
} as const;
