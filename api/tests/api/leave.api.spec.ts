import { and, eq } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import { auditEvents, notifications } from '../../src/database/schema';
import { createEmployee, Person } from '../support/builders';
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
