import { and, eq, sql } from 'drizzle-orm';
import { Day, dhakaInstant } from '../../src/common/clock';
import { attendance, enquiries, notifications } from '../../src/database/schema';
import { PresenceService } from '../../src/reassignment/presence.service';
import { ReassignmentService } from '../../src/reassignment/reassignment.service';
import { checkIn as savedCheckIn, createEmployee, createEnquiry, createLeave, Person } from '../support/builders';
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
  afterEach(() => jest.restoreAllMocks());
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
  const checkOut = (person: Person) => post(person, 'attendance/check-out');
  const get = (person: Person, path: string) => t.http.get(`/api/v1/${path}`).set(person.auth);
  const refusal = (res: { status: number; body: { code: string } }) => [res.status, res.body.code];
  const names = (res: { body: { data: { employee: { name: string } }[] } }) =>
    res.body.data.map(({ employee }) => employee.name);
  /** The salespeople who would get an order now. */
  const atWork = async () => (await t.tx((tx) => t.get(PresenceService).candidates(tx))).map(({ id }) => id);
  const openDay = (person: Person, workDate: Day, from = '09:00') =>
    t.db.insert(attendance).values({ employeeId: person.id, workDate, checkInAt: dhakaInstant(workDate, from) });
  const ownerOf = async (id: string) => {
    const [row] = await t.db.select().from(enquiries).where(eq(enquiries.id, id));
    return row.ownerId;
  };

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

    it('refuses a second check-in on the same day', async () => {
      await checkIn(rahim);
      expect(refusal(await checkIn(rahim))).toEqual([409, 'ALREADY_CHECKED_IN']);
      await checkOut(rahim);
      expect(refusal(await checkIn(rahim))).toEqual([409, 'ALREADY_CHECKED_IN']);
      expect(await t.db.$count(attendance)).toBe(1);
      t.clock.set('2026-12-23T00:00:00+06:00');
      expect((await checkIn(rahim)).body.attendance.date).toBe('2026-12-23');
    });

    it('refuses a check-out without a check-in', async () => {
      await openDay(rahim, '2026-12-21');
      expect(refusal(await checkOut(rahim))).toEqual([409, 'NOT_CHECKED_IN']);
      await checkIn(rahim);
      expect((await checkOut(rahim)).status).toBe(200);
    });

    it('refuses a check-in on a day of approved leave', async () => {
      await createLeave(t, rahim, '2026-12-21', '2026-12-22');
      await createLeave(t, nusrat, '2026-12-23', '2026-12-23');
      expect(refusal(await checkIn(rahim))).toEqual([409, 'ON_LEAVE']);
      expect((await checkIn(nusrat)).status).toBe(201);
      t.clock.set('2026-12-23T09:00:00+06:00');
      expect((await checkIn(rahim)).status).toBe(201);
    });

    it('checks out once a day', async () => {
      const { body } = await checkIn(rahim);
      t.clock.set('2026-12-22T18:05:00+06:00');
      const res = await checkOut(rahim);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ...body.attendance, check_out_at: '2026-12-22T18:05:00.000+06:00' });
      expect(await atWork()).toEqual([]);
    });

    it('refuses a second check-out on the same day', async () => {
      await checkIn(rahim);
      const first = await checkOut(rahim);
      t.clock.set('2026-12-22T19:00:00+06:00');
      expect(refusal(await checkOut(rahim))).toEqual([409, 'ALREADY_CHECKED_OUT']);
      expect((await get(rahim, 'attendance')).body.data).toEqual([first.body]);
    });

    it('lists only their own leave and attendance for staff and salespeople', async () => {
      const leave = { start_on: '2026-12-27', end_on: '2026-12-27', reason: 'Family' };
      for (const person of [rahim, cashier]) {
        await checkIn(person);
        await post(person, 'leave-requests', leave);
      }
      for (const person of [rahim, cashier]) {
        expect(names(await get(person, 'attendance'))).toEqual([person.name]);
        expect(names(await get(person, 'leave-requests'))).toEqual([person.name]);
      }
      expect(names(await get(nusrat, 'attendance'))).toEqual([]);
      for (const person of [manager, owner]) expect((await get(person, 'attendance')).body.meta.total).toBe(2);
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

    it('answers 401 without a sign-in', async () => {
      for (const path of ['check-in', 'check-out']) {
        expect((await t.http.post(`/api/v1/attendance/${path}`)).status).toBe(401);
      }
      for (const path of ['', '/missing-check-outs']) {
        expect((await t.http.get(`/api/v1/attendance${path}`)).status).toBe(401);
      }
    });
  });

  describe('the attendance list', () => {
    it('lists one day in the order people arrived, today by default', async () => {
      await openDay(nusrat, '2026-12-21');
      await savedCheckIn(t, rahim, '09:12');
      await savedCheckIn(t, cashier, '08:50', '10:00');
      expect(names(await get(manager, 'attendance'))).toEqual([cashier.name, rahim.name]);
      expect(names(await get(manager, 'attendance?sort=-check_in_at'))).toEqual([rahim.name, cashier.name]);
      expect(names(await get(manager, 'attendance?date=2026-12-21'))).toEqual([nusrat.name]);
      const second = await get(manager, 'attendance?page=2&page_size=1');
      expect(names(second)).toEqual([rahim.name]);
      expect(second.body.meta).toEqual({ page: 2, page_size: 1, total: 2, total_pages: 2 });
    });

    it('refuses a date or a sort it does not know', async () => {
      const field = async (query: string) => {
        const { status, body } = await get(manager, `attendance?${query}`);
        return [status, ...body.errors.map((e: { field: string; code: string }) => `${e.field} ${e.code}`)];
      };
      expect(await field('date=2026-02-30')).toEqual([422, 'date INVALID']);
      expect(await field('date=0000-01-01')).toEqual([422, 'date OUT_OF_RANGE']);
      expect(await field('sort=name')).toEqual([422, 'sort NOT_ALLOWED']);
    });
  });

  describe('E2 Spot a forgotten check-out', () => {
    const missing = (person: Person) => get(person, 'attendance/missing-check-outs');

    it('lists a day without a check-out', async () => {
      await openDay(rahim, '2026-12-21');
      await openDay(cashier, '2026-12-20');
      await savedCheckIn(t, nusrat);
      t.clock.set('2026-12-19T09:00:00+06:00');
      await savedCheckIn(t, nusrat, '09:00', '18:00');
      t.clock.set(DEFAULT_NOW);
      const res = await missing(manager);
      expect(names(res)).toEqual([rahim.name, cashier.name]);
      expect(res.body.data[0]).toMatchObject({ date: '2026-12-21', check_out_at: null });
      expect((await missing(owner)).body.meta.total).toBe(2);
    });

    it('refuses the missing check-outs to salespeople and staff', async () => {
      for (const person of [rahim, cashier]) expect(refusal(await missing(person))).toEqual([403, 'FORBIDDEN']);
    });

    it("does not count yesterday's open check-in as checked in now", async () => {
      await openDay(rahim, '2026-12-21');
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      const leave = await createLeave(t, nusrat, '2026-12-27', '2026-12-28', 'pending');
      const { body } = await post(manager, `leave-requests/${leave.id}/approve`);
      expect([body.moved, body.waiting.length]).toEqual([[], 1]);
      expect(await ownerOf(order.id)).toBeNull();
    });
  });

  describe('the orders at a check-in', () => {
    it('shows which waiting orders moved and how many still wait', async () => {
      const order = await createEnquiry(t, { createdBy: manager, title: 'Story books' });
      const school = await createEnquiry(t, { createdBy: manager, customerType: 'school' });
      const { body } = await checkIn(nusrat);
      expect(body.moved).toEqual([
        { enquiry_id: order.id, title: 'Story books', customer_name: expect.any(String), to_name: 'Nusrat Jahan' },
      ]);
      expect(body.waiting_count).toBe(1);
      expect([await ownerOf(order.id), await ownerOf(school.id)]).toEqual([nusrat.id, null]);
      const told = and(eq(notifications.recipientId, nusrat.id), eq(notifications.kind, 'order_moved'));
      expect(await t.db.$count(notifications, told)).toBe(1);
    });

    it('takes orders away from someone on leave today, whoever checks in', async () => {
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      await createLeave(t, nusrat, '2026-12-22', '2026-12-22');
      expect((await checkIn(cashier)).body).toMatchObject({ moved: [], waiting_count: 1 });
      expect(await ownerOf(order.id)).toBeNull();
      expect((await checkIn(rahim)).body.moved).toHaveLength(1);
      expect(await ownerOf(order.id)).toBe(rahim.id);
    });

    it('saves no check-in when moving the orders fails', async () => {
      jest.spyOn(t.get(ReassignmentService), 'onCheckIn').mockRejectedValueOnce(new Error('no database'));
      expect(refusal(await checkIn(rahim))).toEqual([500, 'INTERNAL_ERROR']);
      expect(await t.db.$count(attendance)).toBe(0);
      expect((await checkIn(rahim)).status).toBe(201);
    });
  });
});
