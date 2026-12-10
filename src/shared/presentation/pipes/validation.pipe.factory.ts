import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

export interface FieldValidationDetail {
  field: string;
  constraints: string[];
}

function flattenValidationErrors(
  errors: readonly ValidationError[],
  parentPath = '',
): FieldValidationDetail[] {
  const details: FieldValidationDetail[] = [];

  for (const error of errors) {
    const fieldPath = parentPath ? `${parentPath}.${error.property}` : error.property;
    if (error.constraints) {
      details.push({
        field: fieldPath,
        constraints: Object.values(error.constraints),
      });
    }
    if (error.children && error.children.length > 0) {
      details.push(...flattenValidationErrors(error.children, fieldPath));
    }
  }

  return details;
}

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors: ValidationError[]) => {
      const details = flattenValidationErrors(errors);
      return new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Request payload validation failed',
        details,
      });
    },
  });
}
