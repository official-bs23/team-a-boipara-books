import { and, eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import {
  auditEvents,
  employees,
  enquiries,
  leaveRequests,
  notifications,
  rosterEntries,
} from '../../src/database/schema';
import { ReassignmentService } from '../../src/reassignment/reassignment.service';
import { checkIn, createEmployee, createEnquiry, createLeave, createShift, Person } from '../support/builders';
import { createTestApp, DEFAULT_NOW, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026. */
describe('deciding leave', () => {
  const SUNDAY = '2026-12-27';
  const THURSDAY = '2026-12-31';
  let t: TestApp;
  let owner: Person;
  let manager: Person;
  let cashier: Person;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
  });
  afterAll(() => t.close());
  afterEach(() => {
    t.clock.set(DEFAULT_NOW);
    jest.restoreAllMocks();
  });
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
  const refusal = (res: { status: number; body: { code: string } }) => [res.status, res.body.code];
  const statusOf = async (id: string) => {
    const [row] = await t.db.select().from(leaveRequests).where(eq(leaveRequests.id, id));
    return row.status;
  };
  const balance = async (person: Person) =>
    (await t.http.get(`/api/v1/leave-balances/${person.id}`).set(person.auth)).body;
  const noticesOf = (person: Person) =>
    t.db
      .select({ kind: notifications.kind, payload: notifications.payload })
      .from(notifications)
      .where(eq(notifications.recipientId, person.id));
  const about = ({ id, name }: Person, leaveId: string) => ({
    leave_id: leaveId,
    employee_id: id,
    employee_name: name,
    start_on: SUNDAY,
    end_on: THURSDAY,
  });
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
          payload: { ...about(cashier, id), status: 'approved' },
        },
      ]);
      expect(await balance(cashier)).toMatchObject({ approved_days: 5, pending_days: 0, remaining: 15 });
    });

    it('refuses leave approval to staff', async () => {
      const id = await ask(cashier);
      const colleague = await createEmployee(t, 'staff');
      for (const person of [colleague, cashier, nusrat]) {
        expect(refusal(await approve(person, id))).toEqual([403, 'FORBIDDEN']);
        expect(refusal(await refuse(person, id))).toEqual([403, 'FORBIDDEN']);
      }
      expect((await t.http.post(`/api/v1/leave-requests/${id}/approve`)).status).toBe(401);
      expect(await statusOf(id)).toBe('pending');
    });

    it('refuses approving your own leave', async () => {
      const id = await ask(manager, '2026-12-23', '2026-12-23');
      expect(refusal(await approve(manager, id))).toEqual([403, 'SELF_APPROVAL']);
      expect(refusal(await refuse(manager, id))).toEqual([403, 'SELF_APPROVAL']);
      const second = await createEmployee(t, 'manager');
      expect(refusal(await approve(second, id))).toEqual([404, 'NOT_FOUND']);
      expect(refusal(await refuse(second, id))).toEqual([404, 'NOT_FOUND']);
      expect(await statusOf(id)).toBe('pending');
      expect((await approve(owner, id)).status).toBe(200);
    });

    it('lets the owner approve leave of salespeople and staff', async () => {
      const ids = [await ask(cashier), await ask(nusrat)];
      for (const id of ids) expect((await approve(owner, id)).body.leave).toMatchObject({ decided_by: owner.id });
      expect(await noticesOf(cashier)).toHaveLength(1);
      expect((await refuse(owner, await ask(cashier, '2026-12-23', '2026-12-23'))).status).toBe(200);
    });

    it('refuses a leave request without using the balance', async () => {
      const id = await ask(cashier);
      const shift = await createShift(t, cashier, SUNDAY, '10:00', '14:00');
      const res = await refuse(manager, id, { note: 'Book fair week' });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id, status: 'refused', note: 'Book fair week', decided_by: manager.id });
      expect(await balance(cashier)).toMatchObject({ approved_days: 0, pending_days: 0, remaining: 20 });
      expect(await noticesOf(cashier)).toEqual([
        { kind: 'leave_decided', payload: { ...about(cashier, id), status: 'refused' } },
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

    it('refuses approving leave after its last day', async () => {
      const id = await ask(cashier, '2026-12-22', '2026-12-23');
      const late = await ask(nusrat, '2026-12-22', '2026-12-23');
      t.clock.set('2026-12-23T11:00:00+06:00');
      expect((await approve(manager, id)).status).toBe(200);
      t.clock.set('2026-12-24T00:00:00+06:00');
      expect(refusal(await approve(manager, late))).toEqual([409, 'LEAVE_ENDED']);
      expect(await statusOf(late)).toBe('pending');
      expect((await refuse(manager, late)).status).toBe(200);
    });

    it('refuses deciding a leave request twice', async () => {
      const refused = await ask(cashier);
      await refuse(manager, refused);
      const approved = await ask(nusrat);
      await approve(manager, approved);
      for (const id of [refused, approved]) {
        expect(refusal(await approve(manager, id))).toEqual([409, 'LEAVE_DECIDED']);
        expect(refusal(await refuse(owner, id))).toEqual([409, 'LEAVE_DECIDED']);
      }
      expect([await statusOf(refused), await statusOf(approved)]).toEqual(['refused', 'approved']);
      expect(await noticesOf(cashier)).toHaveLength(1);
      const cancelled = await createLeave(t, cashier, '2026-12-23', '2026-12-23', 'cancelled');
      expect(refusal(await approve(manager, cancelled.id))).toEqual([409, 'LEAVE_DECIDED']);
    });

    it('approves leave that uses the whole balance', async () => {
      const person = await createEmployee(t, 'staff', { yearlyLeaveDays: 5 });
      expect((await approve(manager, await ask(person))).status).toBe(200);
      expect((await balance(person)).remaining).toBe(0);
    });

    it('checks the balance again when leave is approved', async () => {
      const id = await ask(cashier);
      const setYearlyDays = (yearlyLeaveDays: number) =>
        t.db.update(employees).set({ yearlyLeaveDays }).where(eq(employees.id, cashier.id));
      await setYearlyDays(3);
      expect(refusal(await approve(manager, id))).toEqual([422, 'LEAVE_EXCEEDS_BALANCE']);
      expect(await statusOf(id)).toBe('pending');
      expect(await noticesOf(cashier)).toEqual([]);
      await setYearlyDays(5);
      expect((await approve(manager, id)).status).toBe(200);
    });

    it('counts only approved leave of the same year at approval', async () => {
      const person = await createEmployee(t, 'staff', { yearlyLeaveDays: 2 });
      await createLeave(t, person, '2026-12-01', '2026-12-01');
      const next = await ask(person, '2027-01-03', '2027-01-04');
      const id = await ask(person, SUNDAY, SUNDAY);
      expect((await approve(manager, next)).status).toBe(200);
      expect((await approve(manager, id)).status).toBe(200);
    });

    it('answers 404 for a request that does not exist', async () => {
      for (const id of ['0194f000-0000-7000-8000-000000000000', 'not-an-id']) {
        expect(refusal(await approve(manager, id))).toEqual([404, 'NOT_FOUND']);
        expect(refusal(await refuse(manager, id))).toEqual([404, 'NOT_FOUND']);
      }
    });

    it('refuses a note longer than 500 characters and saves an empty one as no note', async () => {
      const id = await ask(cashier);
      const long = await approve(manager, id, { note: 'x'.repeat(501) });
      expect([long.status, long.body.errors]).toMatchObject([422, [{ field: 'note', code: 'TOO_LONG' }]]);
      expect((await approve(manager, id, { note: '   ' })).body.leave.note).toBeNull();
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

  describe('the orders of a salesperson whose leave is approved', () => {
    const ownerOf = async (id: string) => {
      const [row] = await t.db.select().from(enquiries).where(eq(enquiries.id, id));
      return row.ownerId;
    };

    it('shows the approver which orders moved and which wait', async () => {
      const rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia' });
      await checkIn(t, rahim);
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat, title: 'Story books' });
      const school = await createEnquiry(t, { owner: nusrat, createdBy: nusrat, customerType: 'school' });
      const { body } = await approve(manager, await ask(nusrat));
      expect(body.moved).toEqual([
        { enquiry_id: order.id, title: 'Story books', customer_name: expect.any(String), to_name: 'Rahim Mia' },
      ]);
      expect(body.waiting).toEqual([{ enquiry_id: school.id, title: school.title, customer_name: expect.any(String) }]);
      expect([await ownerOf(order.id), await ownerOf(school.id)]).toEqual([rahim.id, null]);
    });

    it('leaves the orders alone when the leave is refused', async () => {
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      await refuse(manager, await ask(nusrat));
      expect(await ownerOf(order.id)).toBe(nusrat.id);
    });

    it('saves nothing when moving the orders fails', async () => {
      const id = await ask(nusrat);
      const shift = await createShift(t, nusrat, SUNDAY, '10:00', '14:00');
      jest.spyOn(t.get(ReassignmentService), 'onLeaveApproved').mockRejectedValueOnce(new Error('no database'));
      expect(refusal(await approve(manager, id))).toEqual([500, 'INTERNAL_ERROR']);
      expect(await statusOf(id)).toBe('pending');
      expect(await t.db.$count(rosterEntries, eq(rosterEntries.id, shift.id))).toBe(1);
      expect([await noticesOf(nusrat), await historyOf(id, 'approved')]).toEqual([[], []]);
      expect((await approve(manager, id)).status).toBe(200);
    });
  });
});
