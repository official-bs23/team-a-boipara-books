import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';
import { AnyColumn, asc, desc, SQL } from 'drizzle-orm';
import { invalid } from './errors';

/** Every list takes these; a list adds its own filters by extending this class. */
export class PageQuery {
  @ApiPropertyOptional({ minimum: 1, default: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20, example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  page_size: number = 20;

  @ApiPropertyOptional({ description: 'Field to sort by; put - in front for descending.', example: '-name' })
  @IsOptional()
  @IsString()
  @Matches(/^-?[a-z_]+$/)
  sort?: string;
}

export interface Page<T> {
  data: T[];
  meta: { page: number; page_size: number; total: number; total_pages: number };
}

export function toPage<T>(data: T[], total: number, query: PageQuery): Page<T> {
  const { page, page_size } = query;
  return { data, meta: { page, page_size, total, total_pages: Math.ceil(total / page_size) } };
}

export function pageWindow(query: PageQuery): { limit: number; offset: number } {
  return { limit: query.page_size, offset: (query.page - 1) * query.page_size };
}

/** Turns "-created_at" into ORDER BY using only the allowed columns; any other field is a 422 naming sort. */
export function orderBy(sort: string | undefined, allowed: Record<string, AnyColumn | SQL>, fallback: string): SQL {
  const value = sort ?? fallback;
  const descending = value.startsWith('-');
  const column = new Map(Object.entries(allowed)).get(descending ? value.slice(1) : value);
  if (!column) throw invalid({ field: 'sort', code: 'NOT_ALLOWED' });
  return descending ? desc(column) : asc(column);
}

/** A LIKE pattern for a search box: wildcards are taken literally and Bangla matches as typed. */
export function searchPattern(q: string): string {
  return `%${q.normalize('NFC').replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
