import { eq, sql } from 'drizzle-orm';
import { enquiries, LeaveStatus } from '../../src/database/schema';
import { checkIn, createEmployee, createEnquiry, createLeave, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Tuesday 22 December 2026, 11:00 in Dhaka. */
describe('leave that is not approved', () => {
  const TODAY = '2026-12-22';
  const NOT_APPROVED: LeaveStatus[] = ['pending', 'refused', 'cancelled'];
  let t: TestApp;
  let manager: Person;
  let nusrat: Person;
  let tanvir: Person;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.db.execute(sql`truncate employees, customers cascade`);
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
    tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Hasan' });
  });

  const post = (person: Person, path: string, body?: object) =>
    t.http.post(`/api/v1/${path}`).set(person.auth).send(body);
  const arrive = (person: Person) => post(person, 'attendance/check-in');
  const roster = (person: Person) =>
    post(manager, 'roster-entries', {
      employee_id: person.id,
      date: TODAY,
      start_time: '14:00',
      end_time: '18:00',
      place: 'shop',
    });
  const ask = async (person: Person): Promise<string> => {
    const leave = { start_on: TODAY, end_on: TODAY, reason: 'Family' };
    const res = await post(person, 'leave-requests', leave);
    expect(res.status).toBe(201);
    return res.body.id;
  };
  const decide = (id: string, action: 'approve' | 'refuse') => post(manager, `leave-requests/${id}/${action}`);
  const ownerOf = async (id: string) => {
    const [row] = await t.db.select().from(enquiries).where(eq(enquiries.id, id));
    return row.ownerId;
  };

  describe('D4 Only approved leave counts', () => {
    it('lets a person with pending leave check in and be rostered', async () => {
      await ask(tanvir);
      expect((await arrive(tanvir)).status).toBe(201);
      expect((await roster(tanvir)).status).toBe(201);
    });

    it('keeps a person with refused leave eligible for orders', async () => {
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      expect((await decide(await ask(tanvir), 'refuse')).status).toBe(200);
      await arrive(tanvir);
      const { body } = await decide(await ask(nusrat), 'approve');
      expect(body.moved).toMatchObject([{ enquiry_id: order.id, to_name: 'Tanvir Hasan' }]);
      expect(await ownerOf(order.id)).toBe(tanvir.id);
    });

    it('does not move orders for pending leave', async () => {
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      const id = await ask(nusrat);
      expect(await ownerOf(order.id)).toBe(nusrat.id);
      expect((await arrive(tanvir)).body).toMatchObject({ moved: [], waiting_count: 0 });
      expect(await ownerOf(order.id)).toBe(nusrat.id);
      await decide(id, 'approve');
      expect(await ownerOf(order.id)).toBe(tanvir.id);
    });

    it.each(NOT_APPROVED)('never makes a person absent for %s leave', async (status) => {
      const order = await createEnquiry(t, { owner: tanvir, createdBy: tanvir });
      await createLeave(t, tanvir, TODAY, TODAY, status);
      await checkIn(t, manager);
      expect((await arrive(nusrat)).body.waiting_count).toBe(0);
      expect(await ownerOf(order.id)).toBe(tanvir.id);
      expect((await arrive(tanvir)).status).toBe(201);
      expect((await roster(tanvir)).status).toBe(201);
    });

    it('makes a person absent once the leave is approved', async () => {
      await createLeave(t, tanvir, TODAY, TODAY);
      expect((await arrive(tanvir)).body.code).toBe('ON_LEAVE');
      expect((await roster(tanvir)).body.code).toBe('ON_LEAVE');
    });
  });
});
