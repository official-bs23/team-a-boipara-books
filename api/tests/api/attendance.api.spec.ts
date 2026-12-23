import { sql } from 'drizzle-orm';
import { PresenceService } from '../../src/reassignment/presence.service';
import { createEmployee, createLeave, Person } from '../support/builders';
import { createTestApp, DEFAULT_NOW, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026, 11:00 in Dhaka. */
describe('attendance', () => {
  const NOW = '2026-12-22T11:00:00.000+06:00';
  let t: TestApp;
  let owner: Person;
  let manager: Person;
  let rahim: Person;
  let nusrat: Person;
  let cashier: Person;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.db.execute(sql`truncate employees, customers cascade`);
    t.clock.set(DEFAULT_NOW);
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    rahim = await createEmployee(t, 'salesperson', { name: 'রহিম মিয়া', trained: true });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
    cashier = await createEmployee(t, 'staff', { name: 'Shirin Akter' });
  });

  const post = (person: Person, path: string, body?: object) =>
    t.http.post(`/api/v1/${path}`).set(person.auth).send(body);
  const checkIn = (person: Person) => post(person, 'attendance/check-in');
  const refusal = (res: { status: number; body: { code: string } }) => [res.status, res.body.code];
  /** The salespeople who would get an order now. */
  const atWork = async () => (await t.tx((tx) => t.get(PresenceService).candidates(tx))).map(({ id }) => id);

  describe('E1 Check in and check out', () => {
    it('checks in once a day', async () => {
      const res = await checkIn(rahim);
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        attendance: {
          id: expect.any(String),
          employee: { id: rahim.id, name: 'রহিম মিয়া' },
          date: '2026-12-22',
          check_in_at: NOW,
          check_out_at: null,
        },
        moved: [],
        waiting_count: 0,
      });
      expect(await atWork()).toEqual([rahim.id]);
      for (const person of [owner, manager, cashier]) expect((await checkIn(person)).status).toBe(201);
    });

    it('refuses a check-in on a day of approved leave', async () => {
      await createLeave(t, rahim, '2026-12-21', '2026-12-22');
      await createLeave(t, nusrat, '2026-12-23', '2026-12-23');
      expect(refusal(await checkIn(rahim))).toEqual([409, 'ON_LEAVE']);
      expect((await checkIn(nusrat)).status).toBe(201);
      t.clock.set('2026-12-23T09:00:00+06:00');
      expect((await checkIn(rahim)).status).toBe(201);
    });

    it('allows a check-in on a weekend day without a shift', async () => {
      t.clock.set('2026-12-25T10:00:00+06:00');
      expect((await checkIn(rahim)).status).toBe(201);
      expect(await atWork()).toEqual([rahim.id]);
    });

    it('takes the day from the date in Dhaka', async () => {
      t.clock.set('2026-12-22T18:30:00Z');
      expect((await checkIn(rahim)).body.attendance).toMatchObject({
        date: '2026-12-23',
        check_in_at: '2026-12-23T00:30:00.000+06:00',
      });
    });
  });
});
