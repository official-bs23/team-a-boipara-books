import { and, eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import { auditEvents, notifications } from '../../src/database/schema';
import { createEmployee, Person } from '../support/builders';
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
