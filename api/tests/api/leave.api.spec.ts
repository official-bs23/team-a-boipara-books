import { and, eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import { auditEvents, leaveRequests, notifications } from '../../src/database/schema';
import { createEmployee, createLeave, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026. The 25th and 26th are Friday and Saturday. */
describe('leave requests', () => {
  let t: TestApp;
  let owner: Person;
  let manager: Person;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    nusrat = await createEmployee(t, 'salesperson', { name: 'নুসরাত জাহান' });
  });

  const send = (person: Person, body: object) => t.http.post('/api/v1/leave-requests').set(person.auth).send(body);
  const ask = (person: Person, start_on: Day, end_on: Day, reason = 'Family wedding') =>
    send(person, { start_on, end_on, reason });
  const get = (person: Person, path: string) => t.http.get(`/api/v1/${path}`).set(person.auth);
  const list = (person: Person, query = '') => get(person, `leave-requests?${query}`);
  const balance = (person: Person, of = person, query = '') => get(person, `leave-balances/${of.id}?${query}`);
  const refusal = (res: { status: number; body: { code: string; errors: { field: string; code: string }[] } }) => [
    res.status,
    res.body.code,
    ...res.body.errors.map(({ field, code }) => `${field} ${code}`),
  ];
  const noticesFor = (person: Person) =>
    t.db.select().from(notifications).where(eq(notifications.recipientId, person.id));

  describe('D1 Request leave', () => {
    it('counts a Sunday to Thursday request as 5 working days', async () => {
      const res = await ask(nusrat, '2026-12-27', '2026-12-31', '  Family wedding  ');
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.any(String),
        employee: { id: nusrat.id, name: 'নুসরাত জাহান' },
        start_on: '2026-12-27',
        end_on: '2026-12-31',
        days: 5,
        days_taken: null,
        reason: 'Family wedding',
        status: 'pending',
        decided_by: null,
        decided_at: null,
        note: null,
        created_at: '2026-12-22T11:00:00.000+06:00',
      });
    });

    it('skips Friday and Saturday when counting leave', async () => {
      expect((await ask(nusrat, '2026-12-24', '2026-12-27')).body.days).toBe(2);
    });

    it('refuses leave longer than the balance', async () => {
      const cashier = await createEmployee(t, 'staff', { yearlyLeaveDays: 5 });
      await createLeave(t, cashier, '2026-12-01', '2026-12-01');
      expect((await ask(cashier, '2026-12-22', '2026-12-22')).status).toBe(201);
      expect(refusal(await ask(cashier, '2026-12-27', '2026-12-30'))).toEqual([
        422,
        'LEAVE_EXCEEDS_BALANCE',
        'end_on LEAVE_EXCEEDS_BALANCE',
      ]);
      expect((await ask(cashier, '2026-12-27', '2026-12-29')).status).toBe(201);
      expect((await balance(cashier)).body.remaining).toBe(0);
    });

    it('refuses leave that crosses a calendar year', async () => {
      const refused = await ask(nusrat, '2026-12-30', '2027-01-03');
      expect(refusal(refused)).toEqual([422, 'VALIDATION_FAILED', 'end_on CROSSES_YEAR']);
      expect((await ask(nusrat, '2026-12-30', '2026-12-31')).status).toBe(201);
    });

    it('refuses leave that overlaps my own leave', async () => {
      const colleague = await createEmployee(t, 'salesperson');
      expect((await ask(nusrat, '2026-12-28', '2026-12-29')).status).toBe(201);
      expect(refusal(await ask(nusrat, '2026-12-29', '2026-12-30'))).toEqual([409, 'LEAVE_OVERLAP']);
      expect((await ask(nusrat, '2026-12-30', '2026-12-31')).status).toBe(201);
      expect((await ask(colleague, '2026-12-28', '2026-12-29')).status).toBe(201);
    });

    it('lets me ask again for days that were refused or cancelled', async () => {
      await createLeave(t, nusrat, '2026-12-28', '2026-12-29', 'refused');
      await createLeave(t, nusrat, '2026-12-28', '2026-12-29', 'cancelled');
      expect((await ask(nusrat, '2026-12-28', '2026-12-29')).status).toBe(201);
    });

    it('refuses leave that starts in the past', async () => {
      for (const start of ['2026-12-21', '0000-01-01']) {
        const refused = await ask(nusrat, start, '2026-12-23');
        expect(refusal(refused)).toEqual([422, 'VALIDATION_FAILED', 'start_on IN_THE_PAST']);
      }
      expect((await ask(nusrat, '2026-12-22', '2026-12-23')).status).toBe(201);
    });

    it('judges the past by the date in Dhaka', async () => {
      t.clock.set('2026-12-22T19:00:00Z');
      const answers = [
        await ask(nusrat, '2026-12-22', '2026-12-23'),
        await ask(nusrat, '2026-12-23', '2026-12-23'),
      ].map((res) => res.status);
      t.clock.set('2026-12-22T11:00:00+06:00');
      expect(answers).toEqual([422, 201]);
    });

    it('notifies the approver of a new leave request', async () => {
      const before = (await noticesFor(manager)).length;
      const { body } = await ask(nusrat, '2026-12-27', '2026-12-31');
      const notices = await noticesFor(manager);
      expect(notices).toHaveLength(before + 1);
      expect(notices.at(-1)).toMatchObject({
        kind: 'leave_requested',
        payload: {
          leave_id: body.id,
          employee_id: nusrat.id,
          employee_name: 'নুসরাত জাহান',
          start_on: '2026-12-27',
          end_on: '2026-12-31',
          days: 5,
        },
      });
      expect(await noticesFor(owner)).toHaveLength(0);
      const second = await createEmployee(t, 'manager');
      expect((await ask(second, '2026-12-27', '2026-12-27')).status).toBe(201);
      expect(await noticesFor(owner)).toHaveLength(1);
      expect(await noticesFor(second)).toHaveLength(0);
    });

    it("answers 404 for a colleague's leave request", async () => {
      const colleague = await createEmployee(t, 'staff');
      const { body } = await ask(nusrat, '2026-12-27', '2026-12-31');
      const read = (person: Person, id = body.id) => get(person, `leave-requests/${id}`);
      expect((await read(nusrat)).body).toEqual(body);
      expect(refusal(await read(colleague))).toEqual([404, 'NOT_FOUND']);
      expect([(await read(manager)).status, (await read(owner)).status]).toEqual([200, 200]);
      expect((await read(manager, 'not-an-id')).status).toBe(404);
      expect((await read(manager, '0194f000-0000-7000-8000-000000000000')).status).toBe(404);
    });

    it('counts leave against the balance of its own year', async () => {
      const cashier = await createEmployee(t, 'staff', { yearlyLeaveDays: 2 });
      await createLeave(t, cashier, '2026-11-02', '2026-11-02');
      await createLeave(t, cashier, '2026-11-03', '2026-11-03');
      expect((await ask(cashier, '2026-12-27', '2026-12-27')).body.code).toBe('LEAVE_EXCEEDS_BALANCE');
      const next = await ask(cashier, '2027-01-03', '2027-01-04');
      expect([next.status, next.body.status]).toEqual([201, 'pending']);
    });

    it('refuses leave without a working day', async () => {
      const refused = await ask(nusrat, '2026-12-25', '2026-12-26');
      expect(refusal(refused)).toEqual([422, 'VALIDATION_FAILED', 'end_on NO_WORKING_DAY']);
      expect((await ask(nusrat, '2026-12-24', '2026-12-26')).body.days).toBe(1);
    });

    it('refuses a leave reason longer than 500 characters', async () => {
      const refused = await ask(nusrat, '2026-12-27', '2026-12-27', 'x'.repeat(501));
      expect(refusal(refused)).toEqual([422, 'VALIDATION_FAILED', 'reason TOO_LONG']);
      expect((await ask(nusrat, '2026-12-27', '2026-12-27', 'x'.repeat(500))).status).toBe(201);
    });

    it('refuses a leave request from the owner', async () => {
      expect(refusal(await ask(owner, '2026-12-27', '2026-12-27'))).toEqual([403, 'FORBIDDEN']);
      expect((await list(owner)).status).toBe(200);
    });

    it('names every bad field, and an end before the start', async () => {
      const bad = await send(nusrat, { start_on: '2026-02-30', reason: '   ' });
      expect(refusal(bad)).toEqual([
        422,
        'VALIDATION_FAILED',
        'start_on INVALID',
        'end_on REQUIRED',
        'reason REQUIRED',
      ]);
      const backwards = await ask(nusrat, '2026-12-28', '2026-12-27');
      expect(refusal(backwards)).toEqual([422, 'VALIDATION_FAILED', 'end_on BEFORE_START']);
    });

    it('answers 401 without a sign-in', async () => {
      const paths = ['leave-requests', `leave-requests/${nusrat.id}`, `leave-balances/${nusrat.id}`];
      for (const path of paths) expect((await t.http.get(`/api/v1/${path}`)).status).toBe(401);
      expect((await t.http.post('/api/v1/leave-requests').send({})).status).toBe(401);
    });
  });

  describe('the leave list', () => {
    it('lists only their own leave for staff and salespeople', async () => {
      const cashier = await createEmployee(t, 'staff');
      const mine = await ask(nusrat, '2026-12-27', '2026-12-27');
      const theirs = await ask(cashier, '2026-12-27', '2026-12-27');
      expect((await list(nusrat)).body.data).toEqual([mine.body]);
      expect((await list(cashier)).body.data).toEqual([theirs.body]);
      expect((await list(nusrat, `employee_id=${cashier.id}`)).body.data).toEqual([]);
      for (const person of [manager, owner]) {
        const ids = (await list(person, 'page_size=100')).body.data.map((leave: { id: string }) => leave.id);
        expect(ids).toEqual(expect.arrayContaining([mine.body.id, theirs.body.id]));
      }
    });

    it('filters by status and person, sorts and pages', async () => {
      await createLeave(t, nusrat, '2026-12-01', '2026-12-01', 'approved');
      await createLeave(t, nusrat, '2026-12-03', '2026-12-03', 'pending');
      await createLeave(t, nusrat, '2026-12-02', '2026-12-02', 'pending');
      const starts = async (query: string) =>
        (await list(manager, `employee_id=${nusrat.id}&${query}`)).body.data.map(
          (leave: { start_on: Day }) => leave.start_on,
        );
      expect(await starts('sort=start_on')).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
      expect(await starts('sort=-start_on&status=pending')).toEqual(['2026-12-03', '2026-12-02']);
      expect(await starts('sort=start_on&page_size=2&page=2')).toEqual(['2026-12-03']);
      const { meta } = (await list(manager, `employee_id=${nusrat.id}&page_size=2`)).body;
      expect(meta).toEqual({ page: 1, page_size: 2, total: 3, total_pages: 2 });
    });

    it('refuses filters it does not know', async () => {
      expect(refusal(await list(manager, 'status=lost&employee_id=5'))).toEqual([
        422,
        'VALIDATION_FAILED',
        'status NOT_ALLOWED',
        'employee_id INVALID',
      ]);
      expect(refusal(await list(manager, 'sort=reason'))).toEqual([422, 'VALIDATION_FAILED', 'sort NOT_ALLOWED']);
    });
  });

  describe('the leave balance', () => {
    it('shows approved, pending and remaining days of one year', async () => {
      await createLeave(t, nusrat, '2026-12-01', '2026-12-01', 'approved');
      await createLeave(t, nusrat, '2026-12-02', '2026-12-02', 'refused');
      const cancelled = await createLeave(t, nusrat, '2026-12-06', '2026-12-10', 'cancelled');
      await t.db.update(leaveRequests).set({ days: 5, daysTaken: 2 }).where(eq(leaveRequests.id, cancelled.id));
      await ask(nusrat, '2026-12-27', '2026-12-31');
      await ask(nusrat, '2027-01-03', '2027-01-03');
      const expected = { employee_id: nusrat.id, year: 2026, entitled: 20, approved_days: 3, pending_days: 5 };
      expect((await balance(nusrat)).body).toEqual({ ...expected, remaining: 12 });
      expect((await balance(manager, nusrat, 'year=2027')).body).toMatchObject({ year: 2027, remaining: 19 });
    });

    it("answers 404 for a colleague's balance and 422 for a bad year", async () => {
      const colleague = await createEmployee(t, 'staff');
      expect(refusal(await balance(colleague, nusrat))).toEqual([404, 'NOT_FOUND']);
      expect((await balance(owner, nusrat)).status).toBe(200);
      const unknown = await get(manager, 'leave-balances/0194f000-0000-7000-8000-000000000000');
      expect(unknown.status).toBe(404);
      expect(refusal(await balance(nusrat, nusrat, 'year=soon'))).toEqual([
        422,
        'VALIDATION_FAILED',
        'year OUT_OF_RANGE',
      ]);
      expect((await balance(nusrat, nusrat, 'year=1999')).status).toBe(422);
    });
  });

  it('adds a request to the history without the reason', async () => {
    const { body } = await ask(nusrat, '2026-12-27', '2026-12-31', 'Private matter');
    const events = await t.db
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.entity, 'leave_request'), eq(auditEvents.entityId, body.id)));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actorId: nusrat.id,
      action: 'created',
      after: { status: 'pending', start_on: '2026-12-27', end_on: '2026-12-31', days: 5 },
    });
    expect(JSON.stringify(events) + t.logLines.join('')).not.toMatch(/Private matter/);
  });
});
