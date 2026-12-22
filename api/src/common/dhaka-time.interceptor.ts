import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { dhakaIso } from './clock';

/** Replaces every Date in an answer with ISO 8601 text in Dhaka time. */
export function withDhakaTimes(value: unknown): unknown {
  if (value instanceof Date) return dhakaIso(value);
  if (Array.isArray(value)) return value.map(withDhakaTimes);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, withDhakaTimes(inner)]));
  }
  return value;
}

/** Services return plain Dates; the API writes them all as +06:00, so no module formats times itself. */
@Injectable()
export class DhakaTimeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map(withDhakaTimes));
  }
}
