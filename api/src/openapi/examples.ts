/** Helpers for example bodies. Each module keeps its own examples beside its controller. All data is invented. */

/** A fixed id for examples: exampleId(3) is always the same employee, order or request. */
export const exampleId = (n: number) => `0194f000-0000-7000-8000-${String(n).padStart(12, '0')}`;

export const EXAMPLE_TIME = '2026-12-22T11:00:00.000+06:00';

export function pageExample<T>(...data: T[]) {
  return { data, meta: { page: 1, page_size: 20, total: data.length, total_pages: 1 } };
}
