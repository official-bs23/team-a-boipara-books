import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AppError, FieldError } from '../common/errors';
import { ErrorCode } from '../common/messages';
import { toProblem } from '../common/problem.filter';
import { exampleId } from './examples';

const EXAMPLE_REQUEST_ID = exampleId(999);

export interface ErrorExample {
  status: number;
  code: ErrorCode;
  fields?: FieldError[];
}

export interface ApiDocOptions {
  summary: string;
  description?: string;
  /** The route is marked @Public(), so it cannot answer the sign-in errors. */
  public?: boolean;
  request?: { type?: unknown; example: unknown };
  success: { status: number; example?: unknown; description?: string };
  errors?: ErrorExample[];
}

/** Errors every protected operation can return. */
const AUTH_ERRORS: ErrorExample[] = [
  { status: 401, code: 'UNAUTHENTICATED' },
  { status: 403, code: 'FORBIDDEN' },
];

export function problemExample(error: ErrorExample) {
  return toProblem(new AppError(error.status, error.code, error.fields ?? []), EXAMPLE_REQUEST_ID);
}

/**
 * One decorator per operation: summary, a request example, a success example and an example for every
 * error the operation can return, so the generated documentation always carries all three.
 */
export function ApiDoc(options: ApiDocOptions): MethodDecorator {
  const decorators = [ApiOperation({ summary: options.summary, description: options.description })];
  if (options.request) {
    decorators.push(
      ApiBody({
        type: options.request.type as never,
        examples: { example: { value: options.request.example } },
      }),
    );
  }
  const { status: successStatus, description = 'Success', example } = options.success;
  decorators.push(
    ApiResponse({
      status: successStatus,
      description,
      ...(example === undefined ? {} : { content: { 'application/json': { example } } }),
    }),
  );
  const errors = [...(options.public ? [] : AUTH_ERRORS), ...(options.errors ?? [])];
  const byStatus = new Map<number, ErrorExample[]>();
  for (const error of errors) byStatus.set(error.status, [...(byStatus.get(error.status) ?? []), error]);
  for (const [status, list] of byStatus) {
    decorators.push(
      ApiResponse({
        status,
        description: list.map((error) => error.code).join(' or '),
        content: {
          'application/problem+json': {
            examples: Object.fromEntries(list.map((error) => [error.code, { value: problemExample(error) }])),
          },
        },
      }),
    );
  }
  return applyDecorators(...decorators);
}
