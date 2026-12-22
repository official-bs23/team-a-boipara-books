import { ErrorCode, FieldErrorCode } from './messages';

export interface FieldError {
  field: string;
  code: FieldErrorCode;
}

/**
 * An expected refusal with a stable code; the problem filter turns it into problem+json.
 * Name the field when the refusal is about one: `new AppError(422, 'NOT_A_WORKING_DAY', 'next_follow_up_on')`.
 */
export class AppError extends Error {
  readonly fieldErrors: FieldError[];

  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    field?: string | FieldError[],
  ) {
    super(code);
    this.fieldErrors = typeof field === 'string' ? [{ field, code }] : (field ?? []);
  }
}

export const notFound = (): AppError => new AppError(404, 'NOT_FOUND');
export const forbidden = (): AppError => new AppError(403, 'FORBIDDEN');
export const unauthenticated = (): AppError => new AppError(401, 'UNAUTHENTICATED');
export const conflict = (code: ErrorCode): AppError => new AppError(409, code);
/** A 422 for one or more bad fields. */
export const invalid = (...fieldErrors: FieldError[]): AppError => new AppError(422, 'VALIDATION_FAILED', fieldErrors);

/** The name of the database constraint that refused a write, or undefined when the error is something else. */
export function violatedConstraint(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const candidate = current as { code?: string; constraint?: string; cause?: unknown };
    if (candidate.code?.startsWith('23')) return candidate.constraint;
    current = candidate.cause;
  }
  return undefined;
}

/** For `.catch()`: answers with `refusal` when the write broke `constraint`, and passes any other error on. */
export function onViolation(constraint: string, refusal: AppError): (error: unknown) => never {
  return (error) => {
    throw violatedConstraint(error) === constraint ? refusal : error;
  };
}
