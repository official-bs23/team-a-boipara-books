import { EXAMPLE_TIME, exampleId } from '../openapi/examples';

export const ENQUIRY_EXAMPLE = {
  id: exampleId(20),
  customer_id: exampleId(10),
  customer_name: 'Udayan School',
  customer_type: 'school',
  title: '300 class-six textbooks',
  estimated_value: 120_000,
  currency: 'BDT',
  source: 'phone',
  stage: 'new',
  owner: { id: exampleId(3), name: 'Rahim Mia' },
  waiting: false,
  lost_reason: null,
  lost_note: null,
  closed_at: null,
  next_follow_up_on: '2026-12-27',
  created_by: exampleId(3),
  created_at: EXAMPLE_TIME,
};

export const CREATE_ENQUIRY_EXAMPLE = {
  customer_id: exampleId(10),
  title: '300 class-six textbooks',
  estimated_value: 120_000,
  source: 'phone',
  first_follow_up_on: '2026-12-27',
};

export const CHANGE_STAGE_EXAMPLE = {
  stage: 'quotation',
  estimated_value: 120_000,
};
