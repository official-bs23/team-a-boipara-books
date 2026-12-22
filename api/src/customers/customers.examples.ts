import { EXAMPLE_TIME, exampleId } from '../openapi/examples';

export const CUSTOMER_EXAMPLE = {
  id: exampleId(10),
  name: 'Udayan School',
  type: 'school',
  phone: '01711000001',
  email: 'office@udayan.test',
  address: 'Dhanmondi, Dhaka',
  contact_person: 'Head teacher',
  created_at: EXAMPLE_TIME,
};

export const CREATE_CUSTOMER_EXAMPLE = {
  name: 'Udayan School',
  type: 'school',
  phone: '01711000001',
  email: 'office@udayan.test',
  address: 'Dhanmondi, Dhaka',
  contact_person: 'Head teacher',
};

export const CONTACT_EXAMPLE = {
  id: exampleId(11),
  customer_id: exampleId(10),
  kind: 'call',
  note: 'Asked for class six list',
  by: { id: exampleId(3), name: 'Rahim Mia' },
  at: EXAMPLE_TIME,
};

export const CREATE_CONTACT_EXAMPLE = {
  kind: 'call',
  note: 'Asked for class six list',
};

export const CUSTOMER_DETAIL_EXAMPLE = {
  ...CUSTOMER_EXAMPLE,
  enquiries: [
    {
      id: exampleId(20),
      title: '300 class-six textbooks',
      stage: 'quotation',
      estimated_value: 120_000,
      currency: 'BDT',
      source: 'phone',
      owner: { id: exampleId(3), name: 'Rahim Mia' },
      waiting: false,
      created_at: EXAMPLE_TIME,
    },
  ],
  contacts: [CONTACT_EXAMPLE],
};
