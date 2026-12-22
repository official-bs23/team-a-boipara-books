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

export const CHANGE_OWNER_EXAMPLE = {
  owner_id: exampleId(3),
};

export const ENQUIRY_HISTORY_EXAMPLE = {
  data: [
    {
      kind: 'owner_changed',
      from_owner: null,
      to_owner: { id: exampleId(3), name: 'Rahim Mia' },
      reason: 'manual',
      actor: { id: exampleId(2), name: 'Kamal Uddin' },
      at: EXAMPLE_TIME,
    },
  ],
};
