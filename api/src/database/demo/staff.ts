import { Role } from '../../common/context';
import { Tx } from '../database';
import { employees } from '../schema';

export const STAFF = {
  farhana: { name: 'Farhana Kabir', role: 'owner', department: 'Management' },
  kamal: { name: 'Kamal Uddin', role: 'manager', department: 'Management' },
  nusrat: { name: 'Nusrat Jahan', role: 'salesperson', department: 'Sales' },
  rahim: { name: 'Rahim Mia', role: 'salesperson', department: 'Sales', trained: true },
  tanvir: { name: 'Tanvir Ahmed', role: 'salesperson', department: 'Sales' },
  shirin: { name: 'শিরিন আক্তার', role: 'staff', department: 'Cash counter' },
  jamal: { name: 'Jamal Hossain', role: 'staff', department: 'Cash counter' },
  mitu: { name: 'Mitu Das', role: 'staff', department: 'Cash counter' },
  babul: { name: 'বাবুল মিয়া', role: 'staff', department: 'Store' },
  selina: { name: 'Selina Begum', role: 'staff', department: 'Store' },
  arif: { name: 'Arif Hossain', role: 'staff', department: 'Store', left: true },
} satisfies Record<string, { name: string; role: Role; department: string; trained?: boolean; left?: boolean }>;
export type StaffKey = keyof typeof STAFF;
export type StaffIds = Record<StaffKey, string>;

export async function addStaff(tx: Tx, passwordHash: string, createdAt: Date): Promise<StaffIds> {
  const ids: Partial<StaffIds> = {};
  for (const [key, person] of Object.entries(STAFF)) {
    const { name, role, department } = person;
    const [row] = await tx
      .insert(employees)
      .values({
        name,
        role,
        department,
        trainedForSchools: 'trained' in person,
        active: !('left' in person),
        email: `${key}@boipara.test`,
        passwordHash,
        createdAt,
      })
      .returning({ id: employees.id });
    ids[key as StaffKey] = row.id;
  }
  return ids as StaffIds;
}
