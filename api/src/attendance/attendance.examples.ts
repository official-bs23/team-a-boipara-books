import { exampleId } from '../openapi/examples';

const RAHIM = {
  id: exampleId(81),
  employee: { id: exampleId(3), name: 'Rahim Mia' },
  date: '2026-12-22',
  check_in_at: '2026-12-22T09:12:00.000+06:00',
};

const CHECKED_IN_EXAMPLE = { ...RAHIM, check_out_at: null };

export const CHECKED_OUT_EXAMPLE = { ...RAHIM, check_out_at: '2026-12-22T18:05:00.000+06:00' };

export const CHECK_IN_EXAMPLE = {
  attendance: CHECKED_IN_EXAMPLE,
  moved: [
    {
      enquiry_id: exampleId(31),
      title: '300 class-six textbooks',
      customer_name: 'Motijheel Ideal School',
      to_name: 'Rahim Mia',
    },
  ],
  waiting_count: 0,
};
