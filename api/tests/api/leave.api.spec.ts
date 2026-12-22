import { and, eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import { auditEvents, notifications } from '../../src/database/schema';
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
        payload: { leave_id: body.id, start_on: '2026-12-27', end_on: '2026-12-31', days: 5 },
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
