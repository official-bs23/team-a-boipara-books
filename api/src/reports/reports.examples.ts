import { exampleId } from '../openapi/examples';

const RAHIM = { won_count: 2, won_value: 150_000, lost_count: 1, lost_by_reason: { price: 1 }, open_count: 3 };

export const REPORT_EXAMPLE = {
  month: '2026-12',
  currency: 'BDT',
  rows: [{ employee: { id: exampleId(3), name: 'Rahim Mia', role: 'salesperson' }, ...RAHIM }],
  unowned: { won_count: 0, won_value: 0, lost_count: 0, lost_by_reason: {}, open_count: 1 },
  team: { ...RAHIM, open_count: 4 },
};
