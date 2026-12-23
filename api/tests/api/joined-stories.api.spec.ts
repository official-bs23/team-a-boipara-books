import { and, eq, inArray, sql } from 'drizzle-orm';
import { auditEvents, enquiries } from '../../src/database/schema';
import { createCustomer, createEmployee, Person } from '../support/builders';
import { createTestApp, DEFAULT_NOW, TestApp } from '../support/test-app';

/**
 * The stories of the brief from one end to the other, with leave, attendance, roster and enquiries working
 * together. Everything goes through the API; only the people and the customers are there at the start.
 * The clock stands at Tuesday 22 December 2026, 11:00 in Dhaka.
 */
describe('the units together', () => {
  const TODAY = '2026-12-22';
  const NEXT_SUNDAY = '2026-12-27';
  let t: TestApp;
  let farhana: Person;
  let kamal: Person;
  let nusrat: Person;
  let rahim: Person;
  let tanvir: Person;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.db.execute(sql`truncate employees, customers, audit_events cascade`);
    t.clock.set(DEFAULT_NOW);
    farhana = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    kamal = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan', trained: true });
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
    tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Ahmed' });
  });

  const get = async (person: Person, path: string) =>
    (await t.http.get(`/api/v1/${path}`).set(person.auth).expect(200)).body;
  const post = async (person: Person, path: string, body?: object) => {
    const res = await t.http.post(`/api/v1/${path}`).set(person.auth).send(body);
    expect([path, res.status]).toEqual([path, res.status < 300 ? res.status : 'an answer below 300']);
    return res.body;
  };
  const arrive = (person: Person) => post(person, 'attendance/check-in');
  const ask = async (person: Person, start_on = NEXT_SUNDAY, end_on = NEXT_SUNDAY): Promise<string> =>
    (await post(person, 'leave-requests', { start_on, end_on, reason: 'Family wedding' })).id;
  const approve = (id: string) => post(kamal, `leave-requests/${id}/approve`);
  const record = async (person: Person, title: string, type: 'school' | 'person' = 'person') => {
    const customer = await createCustomer(t, type);
    const order = { customer_id: customer.id, title, estimated_value: 120_000, source: 'phone' };
    return post(person, 'enquiries', { ...order, first_follow_up_on: '2026-12-24' });
  };
  const ownerOf = async (id: string) => (await get(kamal, `enquiries/${id}`)).owner?.name ?? 'nobody';

  describe('F6 Keep the owner history after a cancel', () => {
    it('keeps moved orders with the colleague when leave is cancelled', async () => {
      await arrive(rahim);
      const order = await record(nusrat, '300 class-six textbooks', 'school');
      const leave = await ask(nusrat);
      await approve(leave);
      await post(nusrat, `leave-requests/${leave}/cancel`);
      expect(await ownerOf(order.id)).toBe('Rahim Mia');
      await arrive(nusrat);
      expect(await ownerOf(order.id)).toBe('Rahim Mia');
    });

    it('shows who held each order and why', async () => {
      await arrive(rahim);
      const order = await record(nusrat, '300 class-six textbooks', 'school');
      t.clock.set(`${TODAY}T12:30:00+06:00`);
      await approve(await ask(nusrat));
      const { data } = await get(kamal, `enquiries/${order.id}/history`);
      expect(data).toMatchObject([
        {
          kind: 'owner_changed',
          from_owner: { name: 'Nusrat Jahan' },
          to_owner: { name: 'Rahim Mia' },
          reason: 'leave_approved',
          actor: { name: 'Kamal Uddin' },
          at: `${TODAY}T12:30:00.000+06:00`,
        },
        { kind: 'owner_changed', from_owner: null, to_owner: { name: 'Nusrat Jahan' }, reason: 'created' },
      ]);
    });
  });

  describe('G5 Keep a history of key changes', () => {
    it('records key changes in the history', async () => {
      const leave = await ask(nusrat);
      await approve(leave);
      const shift = await post(kamal, 'roster-entries', {
        employee_id: rahim.id,
        date: NEXT_SUNDAY,
        start_time: '10:00',
        end_time: '14:00',
        place: 'book_fair_stall',
      });
      const order = await record(rahim, 'Story books');
      await t.http
        .patch(`/api/v1/enquiries/${order.id}/stage`)
        .set(rahim.auth)
        .send({ stage: 'quotation' })
        .expect(200);

      const rows = await t.db
        .select()
        .from(auditEvents)
        .where(
          and(
            inArray(auditEvents.entityId, [leave, shift.id, order.id]),
            inArray(auditEvents.action, ['approved', 'created', 'stage_changed']),
          ),
        );
      const change = (entityId: string, action: string) =>
        rows.find((row) => row.entityId === entityId && row.action === action);
      const at = t.clock.now();
      expect(change(leave, 'approved')).toMatchObject({
        actorId: kamal.id,
        at,
        before: { status: 'pending' },
        after: { status: 'approved' },
      });
      expect(change(shift.id, 'created')).toMatchObject({ actorId: kamal.id, at, after: { place: 'book_fair_stall' } });
      expect(change(order.id, 'stage_changed')).toMatchObject({
        actorId: rahim.id,
        at,
        before: { stage: 'new' },
        after: { stage: 'quotation' },
      });
    });
  });

  it('follows a school order from the call to the sale while its salesperson is away', async () => {
    await arrive(tanvir);
    await arrive(rahim);
    const school = await record(nusrat, '300 class-six textbooks', 'school');
    const other = await record(nusrat, 'Story books');

    const result = await approve(await ask(nusrat));
    expect(result.moved.map((row: { title: string; to_name: string }) => [row.title, row.to_name]).sort()).toEqual([
      ['300 class-six textbooks', 'Rahim Mia'],
      ['Story books', 'Tanvir Ahmed'],
    ]);
    expect(await ownerOf(other.id)).toBe('Tanvir Ahmed');
    expect((await get(rahim, 'notifications')).data).toMatchObject([
      { kind: 'order_moved', payload: { enquiry_id: school.id, reason: 'leave_approved' } },
    ]);
    const [followUp] = (await get(rahim, 'follow-ups')).data;
    expect(followUp).toMatchObject({ enquiry_id: school.id, due_on: '2026-12-23' });

    t.clock.set('2026-12-23T10:00:00+06:00');
    await post(rahim, `follow-ups/${followUp.id}/complete`, { outcome: 'Agreed', next_follow_up_on: '2026-12-24' });
    for (const stage of ['quotation', 'won']) {
      await t.http.patch(`/api/v1/enquiries/${school.id}/stage`).set(rahim.auth).send({ stage }).expect(200);
    }
    const { rows } = await get(farhana, 'reports/enquiries?month=2026-12');
    const wins = rows.map((row: { employee: { name: string }; won_value: number }) => [
      row.employee.name,
      row.won_value,
    ]);
    expect(wins).toEqual([
      ['Nusrat Jahan', 0],
      ['Rahim Mia', 120_000],
      ['Tanvir Ahmed', 0],
    ]);
  });

  it('keeps an order waiting overnight and gives it to the first right person in the morning', async () => {
    const order = await record(nusrat, '300 class-six textbooks', 'school');
    expect((await approve(await ask(nusrat))).waiting).toHaveLength(1);
    expect((await get(farhana, 'notifications')).data).toMatchObject([{ kind: 'orders_waiting' }]);
    expect((await get(kamal, 'enquiries/unowned')).data).toMatchObject([{ id: order.id }]);

    t.clock.set('2026-12-23T09:00:00+06:00');
    expect((await arrive(tanvir)).waiting_count).toBe(1);
    expect((await arrive(rahim)).moved).toMatchObject([{ enquiry_id: order.id, to_name: 'Rahim Mia' }]);
    expect((await get(kamal, 'enquiries/unowned')).data).toEqual([]);
  });

  it('leaves no order with anyone away when two leaves are approved at once', async () => {
    const orders = [await record(nusrat, 'First'), await record(nusrat, 'Second'), await record(tanvir, 'Third')];
    const leaves = [await ask(nusrat, TODAY, TODAY), await ask(tanvir, TODAY, TODAY)];
    await arrive(tanvir);
    await arrive(rahim);
    await Promise.all(leaves.map(approve));
    for (const { id } of orders) expect(await ownerOf(id)).toBe('Rahim Mia');
    expect(await t.db.$count(enquiries, eq(enquiries.waiting, true))).toBe(0);
  });
});
