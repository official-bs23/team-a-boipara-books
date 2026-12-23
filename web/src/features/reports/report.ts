import { api } from '../../lib/api';

export interface Numbers {
  won_count: number;
  won_value: number;
  lost_count: number;
  lost_by_reason: Record<string, number>;
  open_count: number;
}

export interface Report {
  month: string;
  rows: (Numbers & { employee: { id: string; name: string } })[];
  /** Null for a salesperson, who reads only their own row. */
  unowned: Numbers | null;
  team: Numbers | null;
}

export const readReport = (month: string) => api.get<Report>(`/reports/enquiries?month=${month}`);

/** The `count` months that end with `last`, oldest first: "2026-01" and 2 give "2025-12" and "2026-01". */
export function monthsUpTo(last: string, count: number): string[] {
  const [year, month] = last.split('-').map(Number);
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(year, month - count + index, 1)).toISOString().slice(0, 7),
  );
}
