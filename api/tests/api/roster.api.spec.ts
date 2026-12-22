import { and, eq } from 'drizzle-orm';
import { auditEvents, rosterEntries } from '../../src/database/schema';
import { createEmployee, createLeave, createShift, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026. The week under test starts on Sunday 27 December. */
describe('the weekly roster', () => {
  const SUNDAY = '2026-12-27';
  const UNKNOWN_ID = '0194f000-0000-7000-8000-000000000000';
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
  const remove = (id: string, by = manager) => t.http.delete(`/api/v1/roster-entries/${id}`).set(by.auth);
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

    it('refuses a roster entry that overlaps another', async () => {
      await add(shift(rahim, SUNDAY));
      expect(refusal(await add(shift(rahim, SUNDAY, '13:00', '17:00')))).toEqual([409, 'ROSTER_OVERLAP']);
      expect(refusal(await add(shift(rahim, SUNDAY)))).toEqual([409, 'ROSTER_OVERLAP']);
      expect((await add(shift(nusrat, SUNDAY, '13:00', '17:00'))).status).toBe(201);
      expect((await open()).body.entries).toHaveLength(2);
    });

    it('allows back-to-back shifts', async () => {
      await add(shift(rahim, SUNDAY));
      expect((await add(shift(rahim, SUNDAY, '14:00', '18:00'))).status).toBe(201);
      expect((await add(shift(rahim, SUNDAY, '08:00', '10:00'))).status).toBe(201);
    });

    it('refuses a roster entry on a day of approved leave', async () => {
      await createLeave(t, nusrat, '2026-12-28', '2026-12-28');
      await createLeave(t, nusrat, '2026-12-30', '2026-12-30', 'pending');
      expect(refusal(await add(shift(nusrat, '2026-12-28')))).toEqual([409, 'ON_LEAVE']);
      const others = [shift(nusrat, SUNDAY), shift(nusrat, '2026-12-29'), shift(nusrat, '2026-12-30')];
      for (const body of [...others, shift(rahim, '2026-12-28')]) expect((await add(body)).status).toBe(201);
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

    it('shows staff only their own shifts and refuses roster changes', async () => {
      const cashier = await createEmployee(t, 'staff');
      const own = await createShift(t, cashier, SUNDAY, '09:00', '15:00');
      const other = await createShift(t, rahim, SUNDAY, '10:00', '14:00');
      const idsFor = async (person: Person) => (await open(person)).body.entries.map((e: { id: string }) => e.id);
      expect(await idsFor(cashier)).toEqual([own.id]);
      expect(await idsFor(rahim)).toEqual([other.id]);
      expect(await idsFor(owner)).toEqual([own.id, other.id]);
      for (const person of [cashier, rahim]) {
        expect(refusal(await add(shift(person, '2026-12-28'), person))).toEqual([403, 'FORBIDDEN']);
        expect(refusal(await remove(own.id, person))).toEqual([403, 'FORBIDDEN']);
      }
      expect(await idsFor(manager)).toHaveLength(2);
      expect((await t.http.get(`/api/v1/roster?week=${SUNDAY}`)).status).toBe(401);
    });

    it('removes a roster entry', async () => {
      const { body } = await add(shift(rahim, SUNDAY));
      const removed = await remove(body.id);
      expect([removed.status, removed.text]).toEqual([204, '']);
      expect((await open()).body.entries).toEqual([]);
      const [event] = await history(body.id, 'removed');
      expect(event).toMatchObject({ actorId: manager.id, entity: 'roster_entry', before: shift(rahim, SUNDAY) });
      expect((await add(shift(rahim, SUNDAY))).status).toBe(201);
    });

    it('answers 404 when the shift to remove does not exist', async () => {
      const { body } = await add(shift(rahim, SUNDAY));
      await remove(body.id);
      for (const id of [body.id, UNKNOWN_ID, 'not-an-id']) {
        expect(refusal(await remove(id))).toEqual([404, 'NOT_FOUND']);
      }
      expect(await history(body.id, 'removed')).toHaveLength(1);
    });

    it('refuses a roster entry for an unknown or deactivated employee', async () => {
      const left = await createEmployee(t, 'staff', { active: false });
      for (const person of [left, { id: UNKNOWN_ID }, { id: 'rahim' }]) {
        const refused = await add(shift(person, SUNDAY));
        expect(refusal(refused)).toEqual([422, 'VALIDATION_FAILED', 'employee_id INVALID']);
      }
      expect((await add(shift(rahim, SUNDAY))).status).toBe(201);
    });

    it('refuses a shift that ends before it starts or is not in 30-minute steps', async () => {
      const refused = async (start: string, end: string) => refusal(await add(shift(rahim, SUNDAY, start, end)));
      expect(await refused('14:00', '10:00')).toEqual([422, 'VALIDATION_FAILED', 'end_time BEFORE_START']);
      expect(await refused('10:00', '10:00')).toEqual([422, 'VALIDATION_FAILED', 'end_time BEFORE_START']);
      expect(await refused('10:15', '14:00')).toEqual([422, 'VALIDATION_FAILED', 'start_time INVALID']);
      expect(await refused('10:00', '14:10')).toEqual([422, 'VALIDATION_FAILED', 'end_time INVALID']);
      expect((await add(shift(rahim, SUNDAY, '10:30', '11:00'))).status).toBe(201);
    });

    it('names every field that is missing or not allowed', async () => {
      expect(refusal(await add({ place: 'warehouse' }))).toEqual([
        422,
        'VALIDATION_FAILED',
        'employee_id REQUIRED',
        'date REQUIRED',
        'start_time REQUIRED',
        'end_time REQUIRED',
        'place NOT_ALLOWED',
      ]);
    });

    it('refuses a shift on a past date', async () => {
      expect(refusal(await add(shift(rahim, '2026-12-21')))).toEqual([422, 'VALIDATION_FAILED', 'date IN_THE_PAST']);
      expect((await add(shift(rahim, '2026-12-22'))).status).toBe(201);
    });

    it('judges a past date by the date in Dhaka', async () => {
      t.clock.set('2026-12-22T19:00:00Z');
      const answers = [await add(shift(rahim, '2026-12-22')), await add(shift(rahim, '2026-12-23'))];
      t.clock.set('2026-12-22T11:00:00+06:00');
      expect(answers.map((res) => res.status)).toEqual([422, 201]);
    });
  });
});
