import { and, eq } from 'drizzle-orm';
import { auditEvents, rosterEntries } from '../../src/database/schema';
import { createEmployee, createShift, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026. The week under test starts on Sunday 27 December. */
describe('the weekly roster', () => {
  const SUNDAY = '2026-12-27';
  let t: TestApp;
  let owner: Person;
  let manager: Person;
  let rahim: Person;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.db.delete(rosterEntries);
    rahim = await createEmployee(t, 'salesperson', { name: 'রহিম মিয়া' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
  });

  const shift = (person: { id: string }, date: string, start_time = '10:00', end_time = '14:00') => ({
    employee_id: person.id,
    date,
    start_time,
    end_time,
    place: 'book_fair_stall',
  });
  const add = (body: object, by = manager) => t.http.post('/api/v1/roster-entries').set(by.auth).send(body);
  const open = (by = manager, query = `week=${SUNDAY}`) => t.http.get(`/api/v1/roster?${query}`).set(by.auth);
  const refusal = (res: { status: number; body: { code: string; errors: { field: string; code: string }[] } }) => [
    res.status,
    res.body.code,
    ...res.body.errors.map(({ field, code }) => `${field} ${code}`),
  ];
  const history = (id: string, action: string) =>
    t.db
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.entityId, id), eq(auditEvents.action, action)));

  describe('E3 Build the weekly roster', () => {
    it('creates a roster entry at the book fair stall', async () => {
      const res = await add(shift(rahim, SUNDAY));
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.any(String),
        employee: { id: rahim.id, name: 'রহিম মিয়া' },
        date: SUNDAY,
        start_time: '10:00',
        end_time: '14:00',
        place: 'book_fair_stall',
      });
      expect((await open()).body).toEqual({ week: SUNDAY, entries: [res.body] });
      const [row] = await t.db.select().from(rosterEntries);
      expect([row.startsAt.toISOString(), row.createdBy]).toEqual(['2026-12-27T04:00:00.000Z', manager.id]);
    });

    it('keeps who added a shift in the change history, without names', async () => {
      const { body } = await add(shift(rahim, SUNDAY), owner);
      const [event] = await history(body.id, 'created');
      expect(event).toMatchObject({ actorId: owner.id, entity: 'roster_entry', after: shift(rahim, SUNDAY) });
      expect(JSON.stringify(event)).not.toContain('রহিম');
    });

    it('requires the roster week to start on a Sunday', async () => {
      expect((await open()).status).toBe(200);
      const refused = async (query: string) => refusal(await open(manager, query));
      expect(await refused('week=2026-12-28')).toEqual([422, 'VALIDATION_FAILED', 'week NOT_A_SUNDAY']);
      expect(await refused('week=2026-02-30')).toEqual([422, 'VALIDATION_FAILED', 'week INVALID']);
      expect(await refused('week=9999-12-26')).toEqual([422, 'VALIDATION_FAILED', 'week OUT_OF_RANGE']);
      expect(await refused('')).toEqual([422, 'VALIDATION_FAILED', 'week REQUIRED']);
    });

    it('shows Sunday to Saturday in the order the shifts start', async () => {
      await createShift(t, rahim, '2026-12-26', '10:00', '14:00');
      await createShift(t, rahim, '2027-01-03', '00:00', '14:00');
      await createShift(t, rahim, '2027-01-02', '20:00', '23:30');
      await createShift(t, nusrat, SUNDAY, '09:00', '10:00');
      await createShift(t, rahim, SUNDAY, '00:00', '01:00');
      const { entries } = (await open()).body;
      expect(entries.map((e: { date: string; start_time: string }) => `${e.date} ${e.start_time}`)).toEqual([
        '2026-12-27 00:00',
        '2026-12-27 09:00',
        '2027-01-02 20:00',
      ]);
    });
  });
});
