import { ValidationError, ValidationPipe } from '@nestjs/common';
import { FieldError, invalid } from './errors';
import { FieldErrorCode } from './messages';

const CONSTRAINT_CODES: Record<string, FieldErrorCode> = {
  isNotEmpty: 'REQUIRED',
  minLength: 'TOO_SHORT',
  maxLength: 'TOO_LONG',
  arrayMaxSize: 'TOO_LONG',
  min: 'OUT_OF_RANGE',
  max: 'OUT_OF_RANGE',
  isIn: 'NOT_ALLOWED',
  isWorkingDay: 'NOT_A_WORKING_DAY',
};

function codeFor(constraints: Record<string, string>, value: unknown): FieldErrorCode {
  if (value === undefined || value === null || value === '') return 'REQUIRED';
  const known = Object.keys(constraints).find((name) => CONSTRAINT_CODES[name]);
  return known ? CONSTRAINT_CODES[known] : 'INVALID';
}

/** One entry per bad field; a field inside an object is written with its path, such as customer.phone. */
export function flattenValidationErrors(errors: ValidationError[], prefix = ''): FieldError[] {
  return errors.flatMap((error) => {
    const field = prefix + error.property;
    const own: FieldError[] = error.constraints ? [{ field, code: codeFor(error.constraints, error.value) }] : [];
    return [...own, ...flattenValidationErrors(error.children ?? [], `${field}.`)];
  });
}

/** Fields a DTO does not declare are dropped, never trusted. Bad fields answer 422, all of them at once. */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    stopAtFirstError: true,
    exceptionFactory: (errors) => invalid(...flattenValidationErrors(errors)),
  });
}
