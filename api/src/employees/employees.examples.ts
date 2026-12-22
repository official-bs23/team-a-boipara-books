import { EXAMPLE_TIME, exampleId } from '../openapi/examples';

export const EMPLOYEE_EXAMPLE = {
  id: exampleId(3),
  name: 'Rahim Mia',
  department: 'Sales',
  role: 'salesperson',
  email: 'rahim@boipara.test',
  trained_for_schools: true,
  yearly_leave_days: 20,
  active: true,
  created_at: EXAMPLE_TIME,
};

export const CREATE_EMPLOYEE_EXAMPLE = {
  name: 'Rahim Mia',
  department: 'Sales',
  role: 'salesperson',
  email: 'rahim@boipara.test',
  password: 'demo-password-1',
  trained_for_schools: true,
  yearly_leave_days: 20,
};
