import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Response } from 'express';
import { AppError } from './errors';
import { ApiRequest } from './http';
import { ERROR_MESSAGES, ErrorCode, fieldMessage } from './messages';

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  code: ErrorCode;
  message: string;
  errors: { field: string; code: string; message: string }[];
  request_id?: string;
}

const HTTP_STATUS_CODES: Record<number, ErrorCode> = {
  400: 'MALFORMED_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'MALFORMED_REQUEST',
  429: 'TOO_MANY_REQUESTS',
};

const TITLES: Record<number, string> = {
  400: 'Bad request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflict',
  413: 'Payload too large',
  422: 'Unprocessable content',
  429: 'Too many requests',
  500: 'Internal server error',
};

export function toProblem(error: AppError, requestId?: string): ProblemDetails {
  return {
    type: `https://boipara.example/problems/${error.code.toLowerCase().replace(/_/g, '-')}`,
    title: TITLES[error.status] ?? 'Error',
    status: error.status,
    code: error.code,
    message: ERROR_MESSAGES[error.code],
    errors: error.fieldErrors.map(({ field, code }) => ({ field, code, message: fieldMessage(code) })),
    request_id: requestId,
  };
}

/** Maps any thrown value to an AppError. Unknown errors become a plain 500 without details. */
export function toAppError(exception: unknown): AppError {
  if (exception instanceof AppError) return exception;
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return new AppError(status, HTTP_STATUS_CODES[status] ?? (status < 500 ? 'MALFORMED_REQUEST' : 'INTERNAL_ERROR'));
  }
  return new AppError(500, 'INTERNAL_ERROR');
}

/** Answers every error as RFC 9457 problem+json. Never leaks a stack trace. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<ApiRequest>();
    const response = http.getResponse<Response>();
    const error = toAppError(exception);
    if (error.status >= 500) {
      const name = exception instanceof Error ? exception.name : 'UnknownError';
      this.logger.error(`Unhandled ${name} on request ${request.requestId ?? '-'}`);
    }
    response.status(error.status).type('application/problem+json').json(toProblem(error, request.requestId));
  }
}
