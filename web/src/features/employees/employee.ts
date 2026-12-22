import { Role } from '../../app/session';
import { LabelKey } from '../../lib/labels';

export interface Employee {
  id: string;
  name: string;
  department: string;
  role: Role;
  email: string;
  trained_for_schools: boolean;
  yearly_leave_days: number;
  active: boolean;
  created_at: string;
}

const ROLES: Role[] = ['owner', 'manager', 'salesperson', 'staff'];

export const roleOptions = (t: (key: LabelKey) => string) =>
  ROLES.map((role) => ({ value: role, label: t(`role.${role}`) }));
