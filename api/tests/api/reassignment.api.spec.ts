import { and, eq, sql } from 'drizzle-orm';
import { Day } from '../../src/common/clock';
import {
  enquiries,
  enquiryOwnerHistory,
  followUps,
  leaveRequests,
  notifications,
  settings,
} from '../../src/database/schema';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PresenceService } from '../../src/reassignment/presence.service';
import { ReassignmentService } from '../../src/reassignment/reassignment.service';
import { checkIn, createCustomer, createEmployee, createEnquiry, createLeave, Person } from '../support/builders';
import { createTestApp, DEFAULT_NOW, TestApp } from '../support/test-app';

describe('orders never left behind', () => {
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
  afterEach(() => jest.restoreAllMocks());

  beforeEach(async () => {
    await t.db.execute(sql`truncate employees, customers, settings, audit_events cascade`);
    t.clock.set(DEFAULT_NOW);
    farhana = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    kamal = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan', trained: true });
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
    tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Hasan' });
  });

  /** Does what the approval does in one transaction: locks, saves the decision, moves the orders. */
  async function approveLeave(person: Person, start: Day = '2026-12-27', end: Day = '2026-12-28') {
    const { id } = await createLeave(t, person, start, end, 'pending');
    const result = await t.tx(async (tx) => {
      await t.get(PresenceService).lockSalespeople(tx, [person.id]);
      const [leave] = await tx
        .update(leaveRequests)
        .set({ status: 'approved', decidedBy: kamal.id, decidedAt: t.clock.now() })
        .where(eq(leaveRequests.id, id))
        .returning();
      return t.get(ReassignmentService).onLeaveApproved(tx, leave);
    });
    return result;
  }

  async function arrive(person: Person) {
    const arrival = await checkIn(t, person);
    return t.tx(async (tx) => {
      await t.get(PresenceService).lockSalespeople(tx, [person.id]);
      return t.get(ReassignmentService).onCheckIn(tx, arrival);
    });
  }

  const ownerOf = async (id: string) => {
    const [row] = await t.db
      .select({ ownerId: enquiries.ownerId, waiting: enquiries.waiting })
      .from(enquiries)
      .where(eq(enquiries.id, id));
    return row.waiting ? 'waiting' : row.ownerId;
  };
  const historyOf = (id: string) =>
    t.db
      .select({
        from: enquiryOwnerHistory.fromOwnerId,
        to: enquiryOwnerHistory.toOwnerId,
        reason: enquiryOwnerHistory.reason,
        by: enquiryOwnerHistory.actorId,
        at: enquiryOwnerHistory.at,
      })
      .from(enquiryOwnerHistory)
      .where(eq(enquiryOwnerHistory.enquiryId, id))
      .orderBy(enquiryOwnerHistory.id);
  const noticesOf = (person: Person) =>
    t.db
      .select({ kind: notifications.kind, payload: notifications.payload })
      .from(notifications)
      .where(eq(notifications.recipientId, person.id));
  const pendingOf = (id: string) =>
    t.db
      .select({ ownerId: followUps.ownerId, dueOn: followUps.dueOn })
      .from(followUps)
      .where(and(eq(followUps.enquiryId, id), eq(followUps.status, 'pending')));
  const giveOrders = async (person: Person, howMany: number) => {
    const customer = await createCustomer(t);
    for (let n = 0; n < howMany; n += 1) {
      await createEnquiry(t, { owner: person, createdBy: person, customerId: customer.id });
    }
  };
  const setCap = (value: number) =>
    t.db.insert(settings).values({ key: 'open_orders_cap', value, updatedAt: t.clock.now() });
  const nusratsOrder = (options: Partial<Parameters<typeof createEnquiry>[1]> = {}) =>
    createEnquiry(t, { owner: nusrat, createdBy: nusrat, ...options });

  describe('when leave is approved', () => {
    it('moves a school order only to a colleague trained for school accounts', async () => {
      await checkIn(t, rahim);
      await checkIn(t, tanvir);
      await giveOrders(rahim, 2);
      const order = await nusratsOrder({ customerType: 'school', title: '300 class-six textbooks' });
      const { moved, waiting } = await approveLeave(nusrat);
      expect(moved).toEqual([
        expect.objectContaining({ enquiry_id: order.id, title: '300 class-six textbooks', to_name: 'Rahim Mia' }),
      ]);
      expect(waiting).toEqual([]);
      expect(await ownerOf(order.id)).toBe(rahim.id);
    });

    it('moves open orders to the checked-in colleague with the fewest open orders', async () => {
      await checkIn(t, rahim, '08:50');
      await checkIn(t, tanvir);
      await giveOrders(rahim, 1);
      const order = await nusratsOrder({ stage: 'quotation' });
      await approveLeave(nusrat);
      expect(await ownerOf(order.id)).toBe(tanvir.id);
    });

    it('gives the colleague a notice and a follow-up due the next working day', async () => {
      t.clock.set('2026-12-24T11:00:00+06:00');
      await checkIn(t, tanvir);
      const order = await nusratsOrder();
      await approveLeave(nusrat);
      expect(await pendingOf(order.id)).toEqual([{ ownerId: tanvir.id, dueOn: '2026-12-27' }]);
      expect(await noticesOf(tanvir)).toEqual([
        { kind: 'order_moved', payload: { enquiry_id: order.id, title: order.title, reason: 'leave_approved' } },
      ]);
    });

    it('rolls back the approval when moving the orders fails', async () => {
      await checkIn(t, tanvir);
      const orders = [await nusratsOrder(), await nusratsOrder()];
      const notices = t.get(NotificationsService);
      const send = notices.notify.bind(notices);
      jest
        .spyOn(notices, 'notify')
        .mockImplementationOnce(send)
        .mockRejectedValueOnce(new Error('the second move fails'));
      await expect(approveLeave(nusrat)).rejects.toThrow('the second move fails');
      const [leave] = await t.db.select().from(leaveRequests).where(eq(leaveRequests.employeeId, nusrat.id));
      expect(leave.status).toBe('pending');
      for (const { id } of orders) {
        expect(await ownerOf(id)).toBe(nusrat.id);
        expect(await historyOf(id)).toEqual([]);
      }
      expect(await noticesOf(tanvir)).toEqual([]);
    });

    it('moves only open orders', async () => {
      await checkIn(t, tanvir);
      const won = await nusratsOrder({ stage: 'won' });
      const lost = await nusratsOrder({ stage: 'lost' });
      expect(await approveLeave(nusrat)).toEqual({ moved: [], waiting: [] });
      expect([await ownerOf(won.id), await ownerOf(lost.id)]).toEqual([nusrat.id, nusrat.id]);
    });

    it('does not move orders before the approval is saved', async () => {
      const leave = await createLeave(t, nusrat, '2026-12-27', '2026-12-27', 'pending');
      const early = t.tx((tx) => t.get(ReassignmentService).onLeaveApproved(tx, leave));
      await expect(early).rejects.toThrow('Save the approval');
    });
  });

  describe('sharing the orders', () => {
    it('recounts open orders after each move', async () => {
      await checkIn(t, rahim, '08:50');
      await checkIn(t, tanvir, '09:00');
      await giveOrders(rahim, 4);
      await giveOrders(tanvir, 3);
      const first = await nusratsOrder({ dueOn: '2026-12-22' });
      const second = await nusratsOrder({ dueOn: '2026-12-23' });
      await approveLeave(nusrat);
      expect([await ownerOf(first.id), await ownerOf(second.id)]).toEqual([tanvir.id, rahim.id]);
    });

    it('breaks a tie by the earliest check-in', async () => {
      await checkIn(t, rahim, '09:10');
      await checkIn(t, tanvir, '09:05');
      const order = await nusratsOrder();
      await approveLeave(nusrat);
      expect(await ownerOf(order.id)).toBe(tanvir.id);
    });

    it('sends the order to the manager when every colleague is at the cap', async () => {
      await setCap(2);
      await checkIn(t, rahim);
      await checkIn(t, tanvir);
      await giveOrders(rahim, 2);
      await giveOrders(tanvir, 1);
      const [last, over] = [await nusratsOrder({ dueOn: '2026-12-22' }), await nusratsOrder({ dueOn: '2026-12-23' })];
      await approveLeave(nusrat);
      expect([await ownerOf(last.id), await ownerOf(over.id)]).toEqual([tanvir.id, kamal.id]);
      expect(await historyOf(over.id)).toMatchObject([{ to: kamal.id, reason: 'cap_reached' }]);
    });

    it('skips colleagues on leave, not checked in or checked out', async () => {
      await checkIn(t, rahim);
      await createLeave(t, rahim, '2026-12-22', '2026-12-22');
      const early = await createEmployee(t, 'salesperson');
      await checkIn(t, early, '08:00', '10:00');
      const order = await nusratsOrder();
      const { waiting } = await approveLeave(nusrat);
      expect(waiting).toHaveLength(1);
      expect(await ownerOf(order.id)).toBe('waiting');
    });

    it('keeps the order waiting when the manager is on leave too', async () => {
      await setCap(1);
      await checkIn(t, tanvir);
      await giveOrders(tanvir, 1);
      await createLeave(t, kamal, '2026-12-22', '2026-12-23');
      const order = await nusratsOrder();
      await approveLeave(nusrat);
      expect(await ownerOf(order.id)).toBe('waiting');
      expect(await noticesOf(farhana)).toHaveLength(1);
    });
  });

  describe('when nobody can take an order', () => {
    it('keeps orders waiting and tells the owner when nobody is checked in', async () => {
      const orders = [await nusratsOrder({ dueOn: '2026-12-22' }), await nusratsOrder({ dueOn: '2026-12-23' })];
      const { moved, waiting } = await approveLeave(nusrat);
      expect([moved.length, waiting.length]).toEqual([0, 2]);
      expect(await noticesOf(farhana)).toEqual([
        {
          kind: 'orders_waiting',
          payload: { enquiries: orders.map(({ id, title }) => ({ enquiry_id: id, title })) },
        },
      ]);
      expect(await pendingOf(orders[0].id)).toEqual([{ ownerId: null, dueOn: '2026-12-22' }]);
    });

    it('keeps a school order waiting when no trained colleague is checked in', async () => {
      await checkIn(t, tanvir);
      const school = await nusratsOrder({ customerType: 'school' });
      const other = await nusratsOrder({ customerType: 'shop' });
      await approveLeave(nusrat);
      expect([await ownerOf(school.id), await ownerOf(other.id)]).toEqual(['waiting', tanvir.id]);
    });

    it('lists unowned orders for the manager', async () => {
      const titles = ['First', 'Second', 'Third'];
      for (const [hour, title] of titles.entries()) {
        t.clock.set(`2026-12-22T1${hour}:00:00+06:00`);
        await createEnquiry(t, { createdBy: rahim, title, customerType: 'school' });
      }
      await nusratsOrder({ title: 'Has an owner' });
      const { body, status } = await t.http.get('/api/v1/enquiries/unowned').set(kamal.auth);
      expect(status).toBe(200);
      expect(body.data.map((order: { title: string }) => order.title)).toEqual(titles);
      expect(body.data[0]).toMatchObject({
        customer: { type: 'school' },
        stage: 'new',
        next_follow_up_on: '2026-12-22',
        created_at: '2026-12-22T10:00:00.000+06:00',
      });
      expect(body.meta.total).toBe(3);
    });

    it('pages and sorts the unowned list, and refuses an unknown sort', async () => {
      await createEnquiry(t, { createdBy: rahim, title: 'Later', dueOn: '2026-12-29' });
      await createEnquiry(t, { createdBy: rahim, title: 'Sooner', dueOn: '2026-12-23' });
      const list = (query: string) => t.http.get(`/api/v1/enquiries/unowned?${query}`).set(farhana.auth);
      const { body } = await list('sort=next_follow_up&page_size=1');
      expect(body.data).toEqual([expect.objectContaining({ title: 'Sooner' })]);
      expect(body.meta).toMatchObject({ total: 2, total_pages: 2 });
      const refused = await list('sort=title');
      expect(refused.status).toBe(422);
      expect(refused.body.errors).toEqual([expect.objectContaining({ field: 'sort' })]);
    });

    it('refuses the unowned list to a salesperson and without a sign-in', async () => {
      expect((await t.http.get('/api/v1/enquiries/unowned').set(rahim.auth)).status).toBe(403);
      expect((await t.http.get('/api/v1/enquiries/unowned')).status).toBe(401);
    });
  });

  describe('at the next check-in', () => {
    it('moves a waiting order at the next eligible check-in', async () => {
      const order = await createEnquiry(t, { createdBy: nusrat, customerType: 'school', dueOn: '2026-12-21' });
      const { moved } = await arrive(rahim);
      expect(moved).toEqual([expect.objectContaining({ enquiry_id: order.id, to_name: 'Rahim Mia' })]);
      expect(await pendingOf(order.id)).toEqual([{ ownerId: rahim.id, dueOn: '2026-12-23' }]);
      expect(await historyOf(order.id)).toMatchObject([{ from: null, to: rahim.id, reason: 'check_in' }]);
      expect(await noticesOf(rahim)).toHaveLength(1);
    });

    it('keeps a school order waiting at an untrained check-in', async () => {
      const order = await createEnquiry(t, { createdBy: nusrat, customerType: 'school' });
      const { moved, waiting } = await arrive(tanvir);
      expect([moved.length, waiting.length]).toEqual([0, 1]);
      expect(await ownerOf(order.id)).toBe('waiting');
      expect(await noticesOf(farhana)).toEqual([]);
    });

    it('moves waiting orders only up to the cap', async () => {
      await giveOrders(rahim, 14);
      const waitingOrders = [];
      for (const hour of [8, 9, 10]) {
        t.clock.set(`2026-12-22T${String(hour).padStart(2, '0')}:00:00+06:00`);
        waitingOrders.push(await createEnquiry(t, { createdBy: nusrat }));
      }
      const { moved, waiting } = await arrive(rahim);
      expect(moved.map((order) => order.enquiry_id)).toEqual([waitingOrders[0].id]);
      expect(waiting).toHaveLength(2);
    });

    it('moves orders still held by someone on leave at the next check-in', async () => {
      await createLeave(t, nusrat, '2026-12-22', '2026-12-23');
      const order = await nusratsOrder();
      const school = await nusratsOrder({ customerType: 'school', title: 'School atlas' });
      await arrive(tanvir);
      expect([await ownerOf(order.id), await ownerOf(school.id)]).toEqual([tanvir.id, 'waiting']);
      expect(await historyOf(order.id)).toMatchObject([
        { from: nusrat.id, to: null, reason: 'owner_on_leave' },
        { from: null, to: tanvir.id, reason: 'check_in' },
      ]);
      expect(await noticesOf(farhana)).toEqual([
        { kind: 'orders_waiting', payload: { enquiries: [{ enquiry_id: school.id, title: 'School atlas' }] } },
      ]);
    });

    it('takes orders from someone on leave when staff check in, and gives none to them', async () => {
      await createLeave(t, nusrat, '2026-12-22', '2026-12-22');
      const order = await nusratsOrder();
      const cashier = await createEmployee(t, 'staff');
      expect(await arrive(cashier)).toMatchObject({ moved: [], waiting: [{ enquiry_id: order.id }] });
    });

    it('leaves orders alone when the leave has not started', async () => {
      await createLeave(t, nusrat, '2026-12-27', '2026-12-27');
      const order = await nusratsOrder();
      expect(await arrive(tanvir)).toEqual({ moved: [], waiting: [] });
      expect(await ownerOf(order.id)).toBe(nusrat.id);
    });
  });
});
