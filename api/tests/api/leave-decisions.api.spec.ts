import { and, eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import { auditEvents, notifications, rosterEntries } from '../../src/database/schema';
import { createEmployee, createShift, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026. */
describe('deciding leave', () => {
  const SUNDAY = '2026-12-27';
  const THURSDAY = '2026-12-31';
  let t: TestApp;
  let manager: Person;
  let cashier: Person;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    cashier = await createEmployee(t, 'staff', { name: 'শিরিন আক্তার' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
  });

  /** Asks through the API, so the days are counted as they are for real. */
  const ask = async (person: Person, start_on: Day = SUNDAY, end_on: Day = THURSDAY): Promise<string> => {
    const body = { start_on, end_on, reason: 'Private matter' };
    const res = await t.http.post('/api/v1/leave-requests').set(person.auth).send(body);
    expect(res.status).toBe(201);
    return res.body.id;
  };
  const decide = (action: 'approve' | 'refuse', by: Person, id: string, body?: object) =>
    t.http.post(`/api/v1/leave-requests/${id}/${action}`).set(by.auth).send(body);
  const approve = (by: Person, id: string, body?: object) => decide('approve', by, id, body);
  const refuse = (by: Person, id: string, body?: object) => decide('refuse', by, id, body);
  const balance = async (person: Person) =>
    (await t.http.get(`/api/v1/leave-balances/${person.id}`).set(person.auth)).body;
  const noticesOf = (person: Person) =>
    t.db
      .select({ kind: notifications.kind, payload: notifications.payload })
      .from(notifications)
      .where(eq(notifications.recipientId, person.id));
  const historyOf = (id: string, action: string) =>
    t.db
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.entityId, id), eq(auditEvents.action, action)));

  describe('D2 Approve or refuse leave', () => {
    it('approves a leave request and notifies the requester', async () => {
      const id = await ask(cashier);
      const res = await approve(manager, id, { note: '  Enjoy  ' });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        leave: {
          id,
          employee: { id: cashier.id, name: 'শিরিন আক্তার' },
          start_on: SUNDAY,
          end_on: THURSDAY,
          days: 5,
          days_taken: null,
          reason: 'Private matter',
          status: 'approved',
          decided_by: manager.id,
          decided_at: '2026-12-22T11:00:00.000+06:00',
          note: 'Enjoy',
          created_at: '2026-12-22T11:00:00.000+06:00',
        },
        moved: [],
        waiting: [],
        removed_shifts: [],
      });
      expect(await noticesOf(cashier)).toEqual([
        {
          kind: 'leave_decided',
          payload: { leave_id: id, status: 'approved', start_on: SUNDAY, end_on: THURSDAY },
        },
      ]);
      expect(await balance(cashier)).toMatchObject({ approved_days: 5, pending_days: 0, remaining: 15 });
    });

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

    it('removes shifts on the days of approved leave', async () => {
      const id = await ask(nusrat, '2026-12-28', '2026-12-29');
      await createShift(t, nusrat, SUNDAY, '10:00', '14:00');
      const evening = await createShift(t, nusrat, '2026-12-29', '15:00', '21:00');
      const stall = await createShift(t, nusrat, '2026-12-28', '10:00', '14:00', 'book_fair_stall');
      await createShift(t, nusrat, '2026-12-30', '10:00', '14:00');
      await createShift(t, cashier, '2026-12-28', '10:00', '14:00');
      const { body } = await approve(manager, id);
      const employee = { id: nusrat.id, name: 'Nusrat Jahan' };
      expect(body.removed_shifts).toEqual([
        {
          id: stall.id,
          employee,
          date: '2026-12-28',
          start_time: '10:00',
          end_time: '14:00',
          place: 'book_fair_stall',
        },
        { id: evening.id, employee, date: '2026-12-29', start_time: '15:00', end_time: '21:00', place: 'shop' },
      ]);
      const left = await t.db.select().from(rosterEntries).where(eq(rosterEntries.employeeId, nusrat.id));
      expect(left.map(({ workDate }) => workDate).sort()).toEqual([SUNDAY, '2026-12-30']);
      expect(await t.db.$count(rosterEntries, eq(rosterEntries.employeeId, cashier.id))).toBe(1);
      const [event] = await historyOf(stall.id, 'removed');
      expect(event).toMatchObject({ actorId: manager.id, before: { employee_id: nusrat.id, date: '2026-12-28' } });
    });

    it('keeps the decision in the history without the reason or the note', async () => {
      const id = await ask(cashier);
      await approve(manager, id, { note: 'Secret note' });
      const [event] = await historyOf(id, 'approved');
      expect(event).toMatchObject({
        actorId: manager.id,
        entity: 'leave_request',
        before: { status: 'pending' },
        after: { status: 'approved', start_on: SUNDAY, end_on: THURSDAY, days: 5 },
      });
      expect(JSON.stringify(event) + t.logLines.join('')).not.toMatch(/Secret note|Private matter/);
    });
  });
});
