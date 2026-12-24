import argon2 from 'argon2';
import { Clock, dhakaInstant } from '../common/clock';
import { Db } from './database';
import { addCustomers } from './demo/customers';
import { monthsBefore } from './demo/dates';
import { addEnquiries } from './demo/enquiries';
import { addLeave } from './demo/leave';
import { addStaff } from './demo/staff';
import { addAttendance, addRoster } from './demo/work';
import { employees, settings } from './schema';

/*
 * Invented demo data only: no real people, shops, schools or phone numbers.
 * Every page has something to show for every role, and it is ready for the two stories the shop asked for:
 * 1. Nusrat holds an open school order and has asked for leave. Rahim (trained for schools) and Tanvir
 *    (not trained, fewer orders) are at work. When Kamal approves the leave, the school order goes to Rahim.
 * 2. Rahim is on shift at the book fair stall today, so an enquiry from the stall goes to him.
 *    One enquiry came in before that shift began, so it waits until the next salesperson checks in.
 */

/** Fills an empty database and answers true; leaves a database that has employees alone and answers false. */
export async function seed(db: Db, password: string, clock: Clock): Promise<boolean> {
  if ((await db.$count(employees)) > 0) return false;
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await db.transaction(async (tx) => {
    const today = clock.today();
    const start = dhakaInstant(`${monthsBefore(today, 6)}-01`, '10:00');
    const staff = await addStaff(tx, passwordHash, start);
    await tx.insert(settings).values({ key: 'open_orders_cap', value: 15, updatedAt: start });
    const customers = await addCustomers(tx, staff, today, start);
    await addEnquiries(tx, { staff, customers, clock });
    await addLeave(tx, staff, today);
    await addAttendance(tx, staff, clock);
    await addRoster(tx, staff, clock);
  });
  return true;
}
