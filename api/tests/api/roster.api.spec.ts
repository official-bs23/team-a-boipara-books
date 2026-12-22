import { rosterEntries } from '../../src/database/schema';
import { createEmployee, createShift, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026. The week under test starts on Sunday 27 December. */
describe('the weekly roster', () => {
  const SUNDAY = '2026-12-27';
  let t: TestApp;
  let manager: Person;
  let rahim: Person;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.db.delete(rosterEntries);
    rahim = await createEmployee(t, 'salesperson', { name: 'রহিম মিয়া' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
  });

  const open = (by = manager, query = `week=${SUNDAY}`) => t.http.get(`/api/v1/roster?${query}`).set(by.auth);
  const refusal = (res: { status: number; body: { code: string; errors: { field: string; code: string }[] } }) => [
    res.status,
    res.body.code,
    ...res.body.errors.map(({ field, code }) => `${field} ${code}`),
  ];
  describe('E3 Build the weekly roster', () => {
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
