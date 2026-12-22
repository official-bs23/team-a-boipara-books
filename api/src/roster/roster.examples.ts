import { exampleId } from '../openapi/examples';

const SHIFT = { date: '2026-12-27', start_time: '10:00', end_time: '14:00', place: 'book_fair_stall' };

export const CREATE_ROSTER_ENTRY_EXAMPLE = { employee_id: exampleId(3), ...SHIFT };

export const ROSTER_ENTRY_EXAMPLE = {
  id: exampleId(71),
  employee: { id: exampleId(3), name: 'Rahim Mia' },
  ...SHIFT,
};

export const ROSTER_WEEK_EXAMPLE = { week: '2026-12-27', entries: [ROSTER_ENTRY_EXAMPLE] };
