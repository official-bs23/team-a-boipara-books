import { EXAMPLE_TIME, exampleId } from '../openapi/examples';

export const FOLLOW_UP_EXAMPLE = {
  id: exampleId(30),
  enquiry_id: exampleId(20),
  enquiry_title: '300 class-six textbooks',
  customer_name: 'Udayan School',
  owner: { id: exampleId(3), name: 'Rahim Mia' },
  due_on: '2026-12-22',
  status: 'pending',
  outcome: null,
  completed_at: null,
  created_at: EXAMPLE_TIME,
};

export const LATE_FOLLOW_UP_EXAMPLE = {
  ...FOLLOW_UP_EXAMPLE,
  due_on: '2026-12-17',
  working_days_late: 2,
};

export const COMPLETE_FOLLOW_UP_EXAMPLE = {
  outcome: 'Sent price list',
  next_follow_up_on: '2026-12-28',
};

export const COMPLETE_FOLLOW_UP_RESULT_EXAMPLE = {
  completed: { ...FOLLOW_UP_EXAMPLE, status: 'done', outcome: 'Sent price list', completed_at: EXAMPLE_TIME },
  next: { ...FOLLOW_UP_EXAMPLE, id: exampleId(31), due_on: '2026-12-28' },
};
