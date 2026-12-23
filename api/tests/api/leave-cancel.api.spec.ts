import { and, eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import { auditEvents, leaveRequests, notifications, rosterEntries } from '../../src/database/schema';
import { createEmployee, createLeave, createShift, Person } from '../support/builders';
import { createTestApp, DEFAULT_NOW, TestApp } from '../support/test-app';

/** Leave is asked for on Sunday 20 December 2026. The clock then stands at Tuesday 22 December. */
describe('cancelling leave', () => {
  const SUNDAY = '2026-12-20';
  const THURSDAY = '2026-12-24';
  const NEXT_WEEK = ['2026-12-27', '2026-12-31'] as const;
  let t: TestApp;
  let owner: Person;
  let manager: Person;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  afterEach(() => t.clock.set(DEFAULT_NOW));
  beforeEach(async () => {
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
  });

  const post = (person: Person, path: string, body?: object) =>
    t.http.post(`/api/v1/${path}`).set(person.auth).send(body);
  const ask = async (person: Person, start_on: Day = SUNDAY, end_on: Day = THURSDAY): Promise<string> => {
    t.clock.set('2026-12-20T09:00:00+06:00');
    const res = await post(person, 'leave-requests', { start_on, end_on, reason: 'Private matter' });
    t.clock.set(DEFAULT_NOW);
    expect(res.status).toBe(201);
    return res.body.id;
  };
  const approved = async (person: Person, days: readonly [Day, Day] = NEXT_WEEK, by = manager) => {
    const id = await ask(person, ...days);
    expect((await post(by, `leave-requests/${id}/approve`)).status).toBe(200);
    return id;
  };
  const cancel = (by: Person, id: string) => post(by, `leave-requests/${id}/cancel`);
  const refusal = (res: { status: number; body: { code: string } }) => [res.status, res.body.code];
  const statusOf = async (id: string) => {
    const [row] = await t.db.select().from(leaveRequests).where(eq(leaveRequests.id, id));
    return row.status;
  };
  const balance = async (person: Person) =>
    (await t.http.get(`/api/v1/leave-balances/${person.id}`).set(person.auth)).body;
  /** The people who got a notice that this leave was cancelled. */
  const toldOf = async (id: string) => {
    const rows = await t.db.select().from(notifications).where(eq(notifications.kind, 'leave_decided'));
    const isAbout = (payload: unknown) => {
      const { leave_id, status } = payload as { leave_id: string; status: string };
      return leave_id === id && status === 'cancelled';
    };
    return rows.filter(({ payload }) => isAbout(payload)).map(({ recipientId }) => recipientId);
  };

  describe('D3 Cancel leave', () => {
    it('returns the days of cancelled leave to the balance', async () => {
      const id = await approved(nusrat);
      expect((await balance(nusrat)).remaining).toBe(15);
      const res = await cancel(nusrat, id);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id,
        employee: { id: nusrat.id, name: 'Nusrat Jahan' },
        status: 'cancelled',
        days: 5,
        days_taken: 0,
        decided_by: manager.id,
      });
      expect(await balance(nusrat)).toMatchObject({ approved_days: 0, pending_days: 0, remaining: 20 });
    });

    it('refuses cancelling leave after its last day', async () => {
      const id = await approved(nusrat, [SUNDAY, THURSDAY]);
      t.clock.set('2026-12-25T00:00:00+06:00');
      for (const person of [nusrat, manager, owner]) {
        expect(refusal(await cancel(person, id))).toEqual([409, 'LEAVE_ENDED']);
      }
      expect(await statusOf(id)).toBe('approved');
      expect(await toldOf(id)).toEqual([]);
    });

    it('returns only the days not taken when leave is cancelled part way', async () => {
      const id = await approved(nusrat, [SUNDAY, THURSDAY]);
      expect((await cancel(nusrat, id)).body.days_taken).toBe(2);
      expect(await balance(nusrat)).toMatchObject({ approved_days: 2, remaining: 18 });
    });

    it('lets leave be cancelled on its last day', async () => {
      const id = await approved(nusrat, [SUNDAY, THURSDAY]);
      t.clock.set('2026-12-24T23:59:00+06:00');
      const res = await cancel(nusrat, id);
      expect([res.status, res.body.days_taken]).toEqual([200, 4]);
      expect((await balance(nusrat)).remaining).toBe(16);
    });

    it('uses no days when pending leave is cancelled', async () => {
      const id = await ask(nusrat);
      const res = await cancel(nusrat, id);
      expect(res.body).toMatchObject({ status: 'cancelled', days_taken: 0, decided_by: null });
      expect((await balance(nusrat)).remaining).toBe(20);
      const old = await ask(nusrat);
      t.clock.set('2026-12-30T11:00:00+06:00');
      expect((await cancel(nusrat, old)).status).toBe(200);
    });

    it('lets the approver cancel leave', async () => {
      const id = await approved(nusrat);
      const rahim = await createEmployee(t, 'salesperson');
      const cashier = await createEmployee(t, 'staff');
      for (const person of [rahim, cashier]) {
        expect(refusal(await cancel(person, id))).toEqual([404, 'NOT_FOUND']);
      }
      expect((await cancel(manager, id)).status).toBe(200);
      expect((await balance(nusrat)).remaining).toBe(20);
    });

    it("lets the owner cancel anyone's leave", async () => {
      for (const person of [nusrat, await createEmployee(t, 'staff')]) {
        expect((await cancel(owner, await approved(person))).status).toBe(200);
        expect((await balance(person)).remaining).toBe(20);
      }
      const id = await approved(manager, NEXT_WEEK, owner);
      const second = await createEmployee(t, 'manager');
      expect(refusal(await cancel(second, id))).toEqual([404, 'NOT_FOUND']);
      expect((await cancel(owner, id)).status).toBe(200);
    });

    it('does not bring back removed shifts when leave is cancelled', async () => {
      const shift = await createShift(t, nusrat, '2026-12-28', '10:00', '14:00');
      const id = await approved(nusrat);
      await cancel(nusrat, id);
      expect(await t.db.$count(rosterEntries, eq(rosterEntries.id, shift.id))).toBe(0);
      const again = {
        employee_id: nusrat.id,
        date: '2026-12-28',
        start_time: '10:00',
        end_time: '14:00',
        place: 'shop',
      };
      expect((await post(manager, 'roster-entries', again)).status).toBe(201);
    });

    it('notifies the approver when the requester cancels leave', async () => {
      const byOwner = await approved(nusrat, NEXT_WEEK, owner);
      await cancel(nusrat, byOwner);
      expect(await toldOf(byOwner)).toEqual([owner.id]);

      const pending = await ask(nusrat);
      await cancel(nusrat, pending);
      const told = await toldOf(pending);
      expect(told).toContain(manager.id);
      expect(told).not.toContain(owner.id);
      expect(told).not.toContain(nusrat.id);

      const managers = await ask(manager);
      await cancel(manager, managers);
      expect(await toldOf(managers)).toContain(owner.id);
      expect(await toldOf(managers)).not.toContain(manager.id);
    });

    it('notifies the requester when the approver cancels leave', async () => {
      const id = await approved(nusrat);
      await cancel(manager, id);
      expect(await toldOf(id)).toEqual([nusrat.id]);
      const pending = await ask(nusrat);
      await cancel(owner, pending);
      expect(await toldOf(pending)).toEqual([nusrat.id]);
    });

    it('refuses cancelling leave that was refused or cancelled', async () => {
      const refused = await createLeave(t, nusrat, SUNDAY, THURSDAY, 'refused');
      const id = await ask(nusrat);
      await cancel(nusrat, id);
      for (const decided of [refused.id, id]) {
        expect(refusal(await cancel(nusrat, decided))).toEqual([409, 'LEAVE_DECIDED']);
        expect(refusal(await cancel(manager, decided))).toEqual([409, 'LEAVE_DECIDED']);
      }
      expect(refusal(await post(manager, `leave-requests/${id}/approve`))).toEqual([409, 'LEAVE_DECIDED']);
      expect(await statusOf(refused.id)).toBe('refused');
    });

    it('lets me ask again for the days I cancelled', async () => {
      await cancel(nusrat, await approved(nusrat));
      await ask(nusrat, ...NEXT_WEEK);
      expect((await balance(nusrat)).pending_days).toBe(5);
    });

    it('answers 404 for an unknown request and 401 without a sign-in', async () => {
      for (const id of ['0194f000-0000-7000-8000-000000000000', 'not-an-id']) {
        expect(refusal(await cancel(nusrat, id))).toEqual([404, 'NOT_FOUND']);
      }
      const id = await ask(nusrat);
      expect((await t.http.post(`/api/v1/leave-requests/${id}/cancel`)).status).toBe(401);
      expect(await statusOf(id)).toBe('pending');
    });

    it('keeps the cancel in the history with who did it', async () => {
      const id = await approved(nusrat, [SUNDAY, THURSDAY]);
      await cancel(manager, id);
      const [event] = await t.db
        .select()
        .from(auditEvents)
        .where(and(eq(auditEvents.entityId, id), eq(auditEvents.action, 'cancelled')));
      expect(event).toMatchObject({
        actorId: manager.id,
        entity: 'leave_request',
        before: { status: 'approved', days: 5 },
        after: { status: 'cancelled', days: 5, days_taken: 2 },
      });
      expect(JSON.stringify(event)).not.toContain('Private matter');
    });
  });
});
