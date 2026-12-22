import { eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import { notifications, rosterEntries } from '../../src/database/schema';
import { createEmployee, createShift, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026. */
describe('deciding leave', () => {
  const SUNDAY = '2026-12-27';
  const THURSDAY = '2026-12-31';
  let t: TestApp;
  let manager: Person;
  let cashier: Person;

  beforeAll(async () => {
    t = await createTestApp();
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    cashier = await createEmployee(t, 'staff', { name: 'শিরিন আক্তার' });
  });

  /** Asks through the API, so the days are counted as they are for real. */
  const ask = async (person: Person, start_on: Day = SUNDAY, end_on: Day = THURSDAY): Promise<string> => {
    const body = { start_on, end_on, reason: 'Private matter' };
    const res = await t.http.post('/api/v1/leave-requests').set(person.auth).send(body);
    expect(res.status).toBe(201);
    return res.body.id;
  };
  const decide = (action: 'refuse', by: Person, id: string, body?: object) =>
    t.http.post(`/api/v1/leave-requests/${id}/${action}`).set(by.auth).send(body);
  const refuse = (by: Person, id: string, body?: object) => decide('refuse', by, id, body);
  const balance = async (person: Person) =>
    (await t.http.get(`/api/v1/leave-balances/${person.id}`).set(person.auth)).body;
  const noticesOf = (person: Person) =>
    t.db
      .select({ kind: notifications.kind, payload: notifications.payload })
      .from(notifications)
      .where(eq(notifications.recipientId, person.id));
  describe('D2 Approve or refuse leave', () => {
    it('refuses a leave request without using the balance', async () => {
      const id = await ask(cashier);
      const shift = await createShift(t, cashier, SUNDAY, '10:00', '14:00');
      const res = await refuse(manager, id, { note: 'Book fair week' });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id, status: 'refused', note: 'Book fair week', decided_by: manager.id });
      expect(await balance(cashier)).toMatchObject({ approved_days: 0, pending_days: 0, remaining: 20 });
      expect(await noticesOf(cashier)).toEqual([
        { kind: 'leave_decided', payload: { leave_id: id, status: 'refused', start_on: SUNDAY, end_on: THURSDAY } },
      ]);
      expect(await t.db.$count(rosterEntries, eq(rosterEntries.id, shift.id))).toBe(1);
    });
  });
});
