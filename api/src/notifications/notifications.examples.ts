import { EXAMPLE_TIME, exampleId } from '../openapi/examples';

export const NOTICE_EXAMPLE = {
  id: exampleId(80),
  kind: 'order_moved',
  payload: { enquiry_id: exampleId(20), title: '300 class-six textbooks', reason: 'leave_approved' },
  read_at: null,
  created_at: EXAMPLE_TIME,
};
