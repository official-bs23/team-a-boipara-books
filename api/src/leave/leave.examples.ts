import { EXAMPLE_TIME, exampleId } from '../openapi/examples';

export const CREATE_LEAVE_EXAMPLE = {
  start_on: '2026-12-27',
  end_on: '2026-12-31',
  reason: 'Family wedding in Rajshahi',
};

export const LEAVE_EXAMPLE = {
  id: exampleId(61),
  employee: { id: exampleId(4), name: 'Nusrat Jahan' },
  ...CREATE_LEAVE_EXAMPLE,
  days: 5,
  days_taken: null,
  status: 'pending',
  decided_by: null,
  decided_at: null,
  note: null,
  created_at: EXAMPLE_TIME,
};

const DECISION = { decided_by: exampleId(2), decided_at: EXAMPLE_TIME };

export const REFUSED_LEAVE_EXAMPLE = { ...LEAVE_EXAMPLE, ...DECISION, status: 'refused', note: 'Book fair week' };

const ORDER = { enquiry_id: exampleId(31), title: '300 class-six textbooks', customer_name: 'Motijheel Ideal School' };

export const APPROVAL_EXAMPLE = {
  leave: { ...LEAVE_EXAMPLE, ...DECISION, status: 'approved' },
  moved: [{ ...ORDER, to_name: 'Rahim Mia' }],
  waiting: [],
  removed_shifts: [
    {
      id: exampleId(72),
      employee: LEAVE_EXAMPLE.employee,
      date: '2026-12-28',
      start_time: '10:00',
      end_time: '14:00',
      place: 'shop',
    },
  ],
};

export const CANCELLED_LEAVE_EXAMPLE = { ...LEAVE_EXAMPLE, ...DECISION, status: 'cancelled', days_taken: 0 };

export const BALANCE_EXAMPLE = {
  employee_id: exampleId(4),
  year: 2026,
  entitled: 20,
  approved_days: 3,
  pending_days: 5,
  remaining: 12,
};
