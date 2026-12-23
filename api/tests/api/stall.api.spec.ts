import { and, eq, sql } from 'drizzle-orm';
import { CustomerType, enquiryOwnerHistory, notifications, settings } from '../../src/database/schema';
import {
  checkIn,
  createCustomer,
  createEmployee,
  createEnquiry,
  createLeave,
  createShift,
  Person,
} from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

/** The clock stands at Sunday 27 December 2026, 11:00 in Dhaka, a day of the book fair. */
describe('enquiries at the book fair stall', () => {
  const FAIR_DAY = '2026-12-27';
  let t: TestApp;
  let owner: Person;
  let manager: Person;
  let rahim: Person;
  let tanvir: Person;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.db.execute(sql`truncate employees, customers, settings cascade`);
    t.clock.set(`${FAIR_DAY}T11:00:00+06:00`);
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
    tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Hasan' });
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
  });

  /** Checked in, with a stall shift from 10:00 to 14:00. */
  const atStall = async (person: Person, from = '09:30') => {
    await createShift(t, person, FAIR_DAY, '10:00', '14:00', 'book_fair_stall');
    await checkIn(t, person, from);
  };
  /** Typed in by Nusrat, who is not at the stall herself. */
  const enter = async (customerType: CustomerType = 'person') => {
    const customer = await createCustomer(t, customerType);
    const body = { customer_id: customer.id, title: 'Fair order', estimated_value: 5_000, source: 'book_fair' };
    const res = await t.http.post('/api/v1/enquiries').set(nusrat.auth).send(body);
    expect(res.status).toBe(201);
    return res.body;
  };
  const giveOrders = async (person: Person, howMany: number) => {
    const { id: customerId } = await createCustomer(t);
    for (let n = 0; n < howMany; n += 1) await createEnquiry(t, { owner: person, createdBy: person, customerId });
  };
  const noticesOf = (person: Person) =>
    t.db
      .select({ kind: notifications.kind, payload: notifications.payload })
      .from(notifications)
      .where(eq(notifications.recipientId, person.id));
  const waits = { owner: null, waiting: true, next_follow_up_on: '2026-12-28' };
  const expectWaiting = async (enquiry: { id: string }) => {
    expect(enquiry).toMatchObject(waits);
    expect(await noticesOf(owner)).toEqual([
      { kind: 'orders_waiting', payload: { enquiries: [{ enquiry_id: enquiry.id, title: 'Fair order' }] } },
    ]);
  };

  describe('F5 Route a book fair enquiry to the person at the stall', () => {
    it('sends a book fair enquiry to the person at the stall', async () => {
      await atStall(rahim);
      await checkIn(t, tanvir);
      const enquiry = await enter();
      expect(enquiry).toMatchObject({
        owner: { id: rahim.id, name: 'Rahim Mia' },
        waiting: false,
        next_follow_up_on: '2026-12-28',
      });
      expect(await noticesOf(rahim)).toEqual([
        { kind: 'book_fair_enquiry', payload: { enquiry_id: enquiry.id, title: 'Fair order' } },
      ]);
      const history = and(eq(enquiryOwnerHistory.enquiryId, enquiry.id), eq(enquiryOwnerHistory.reason, 'book_fair'));
      expect(await t.db.$count(enquiryOwnerHistory, history)).toBe(1);
      expect(await noticesOf(owner)).toEqual([]);
    });

    it("does not count a shift's end time as at the stall", async () => {
      await atStall(rahim);
      const ownerAt = async (time: string) => {
        t.clock.set(`${FAIR_DAY}T${time}+06:00`);
        return (await enter()).owner?.id ?? null;
      };
      expect(await ownerAt('09:59:59')).toBeNull();
      expect(await ownerAt('10:00:00')).toBe(rahim.id);
      expect(await ownerAt('13:59:59')).toBe(rahim.id);
      expect(await ownerAt('14:00:00')).toBeNull();
    });

    it('keeps a book fair enquiry waiting when nobody is at the stall', async () => {
      await checkIn(t, rahim);
      await createShift(t, rahim, FAIR_DAY, '10:00', '14:00', 'shop');
      await expectWaiting(await enter());
    });

    it("keeps a school's book fair enquiry for a trained colleague", async () => {
      await atStall(tanvir);
      const enquiry = await enter('school');
      await expectWaiting(enquiry);
      const arrival = await t.http.post('/api/v1/attendance/check-in').set(rahim.auth);
      expect(arrival.body.moved).toMatchObject([{ enquiry_id: enquiry.id, to_name: 'Rahim Mia' }]);
    });

    it('gives a book fair enquiry to the person at the stall with the fewest open orders', async () => {
      await atStall(rahim, '09:00');
      await atStall(tanvir);
      await giveOrders(rahim, 4);
      await giveOrders(tanvir, 2);
      expect((await enter()).owner.id).toBe(tanvir.id);
    });

    it('keeps a book fair enquiry waiting when the person at the stall is at the cap', async () => {
      await atStall(rahim);
      await checkIn(t, manager);
      await giveOrders(rahim, 14);
      expect((await enter()).owner.id).toBe(rahim.id);
      await expectWaiting(await enter());
      await t.db.insert(settings).values({ key: 'open_orders_cap', value: 16, updatedAt: t.clock.now() });
      expect((await enter()).owner.id).toBe(rahim.id);
    });

    it('skips a person on the stall shift who is not at work', async () => {
      const stall = () => createShift(t, tanvir, FAIR_DAY, '10:00', '14:00', 'book_fair_stall');
      await stall();
      expect(await enter()).toMatchObject(waits);
      await checkIn(t, tanvir, '09:00', '10:30');
      expect(await enter()).toMatchObject(waits);
      await atStall(rahim);
      await createLeave(t, rahim, FAIR_DAY, FAIR_DAY);
      expect(await enter()).toMatchObject(waits);
      await atStall(manager);
      expect(await enter()).toMatchObject(waits);
    });
  });
});
