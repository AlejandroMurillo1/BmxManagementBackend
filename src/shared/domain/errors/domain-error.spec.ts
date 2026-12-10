import {
  BusinessRuleViolationError,
  ConflictError,
  DomainError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  UnauthorizedError,
  ValidationDomainError,
} from './domain-error';

describe('DomainError hierarchy', () => {
  it('[SH-ERR-01] should set code, message, details and constructor name on ConflictError', () => {
    const error = new ConflictError('X_CODE', 'Resource conflict', { a: 1 });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toBeInstanceOf(ConflictError);
    expect(error.code).toBe('X_CODE');
    expect(error.message).toBe('Resource conflict');
    expect(error.details).toEqual({ a: 1 });
    expect(error.name).toBe('ConflictError');
  });

  it('[SH-ERR-02] should instantiate all 7 DomainError subclasses properly', () => {
    const subclasses = [
      new ValidationDomainError('VAL', 'val'),
      new BusinessRuleViolationError('BRV', 'brv'),
      new NotFoundError('NF', 'nf'),
      new ConflictError('CNF', 'cnf'),
      new ForbiddenError('FRB', 'frb'),
      new UnauthorizedError('UNA', 'una'),
      new GoneError('GON', 'gon'),
    ];

    for (const err of subclasses) {
      expect(err).toBeInstanceOf(Error);
      expect(err).toBeInstanceOf(DomainError);
      expect(err.name).toBe(err.constructor.name);
    }
  });

  it('[SH-ERR-03] should leave details undefined when omitted', () => {
    const error = new NotFoundError('USER_NOT_FOUND', 'User not found');

    expect(error.details).toBeUndefined();
  });
});
