import { eq } from 'drizzle-orm';
import { dhakaInstant } from '../../src/common/clock';
import { auditEvents, contacts, enquiries } from '../../src/database/schema';
import { createCustomer, createEmployee, createEnquiry, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

describe('customers', () => {
  let t: TestApp;
  let salesperson: Person;
  let staff: Person;

  beforeAll(async () => {
    t = await createTestApp();
    salesperson = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
    staff = await createEmployee(t, 'staff', { name: 'Jamal Hossain' });
  });
  afterAll(() => t.close());

  const add = (body: object, by = salesperson) => t.http.post('/api/v1/customers').set(by.auth).send(body);
  const getOne = (id: string, by = salesperson) => t.http.get(`/api/v1/customers/${id}`).set(by.auth);
  const update = (id: string, body: object, by = salesperson) =>
    t.http.patch(`/api/v1/customers/${id}`).set(by.auth).send(body);
  const addContact = (id: string, body: object, by = salesperson) =>
    t.http.post(`/api/v1/customers/${id}/contacts`).set(by.auth).send(body);

  describe('A1 Record a customer', () => {
    it('creates a customer with a name, type and phone', async () => {
      const res = await add({
        name: 'Udayan School',
        type: 'school',
        phone: '01711000001',
        email: 'Office@Udayan.test',
        address: 'Dhanmondi, Dhaka',
        contact_person: 'Head teacher',
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        name: 'Udayan School',
        type: 'school',
        phone: '01711000001',
        email: 'office@udayan.test',
        address: 'Dhanmondi, Dhaka',
        contact_person: 'Head teacher',
        created_at: '2026-12-22T11:00:00.000+06:00',
      });
    });

    it('rejects a customer without a name with 422 naming name', async () => {
      const res = await add({ type: 'school', phone: '01711000002' });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([{ field: 'name', code: 'REQUIRED', message: expect.any(String) }]);
      const badPhone = await add({ name: 'Bad Phone Shop', type: 'shop', phone: '12345' });
      expect(badPhone.status).toBe(422);
      expect(badPhone.body.errors).toEqual([{ field: 'phone', code: 'INVALID', message: expect.any(String) }]);
    });

    it('saves a Bangla customer name unchanged', async () => {
      const bangla = 'উদয়ন বিদ্যালয়';
      const created = await add({ name: bangla, type: 'school', phone: '01711-000003' });
      expect(created.status).toBe(201);
      expect(created.body.name).toBe(bangla);
      const read = await getOne(created.body.id);
      expect(read.status).toBe(200);
      expect(read.body.name).toBe(bangla);
    });

    it('refuses customer changes to staff with 403', async () => {
      const customer = await createCustomer(t, 'shop', 'Book Corner');
      const answers = [
        await t.http.get('/api/v1/customers').set(staff.auth),
        await add({ name: 'Blocked', type: 'person', phone: '01711000004' }, staff),
        await getOne(customer.id, staff),
        await update(customer.id, { address: 'Dhaka' }, staff),
        await addContact(customer.id, { kind: 'call', note: 'Called' }, staff),
      ];
      expect(answers.map((res) => res.status)).toEqual([403, 403, 403, 403, 403]);
    });

    it('updates a customer and answers 404 for unknown ids', async () => {
      const customer = await createCustomer(t, 'person', 'Old Name');
      const unchanged = await update(customer.id, {});
      expect(unchanged.status).toBe(200);
      expect(unchanged.body).toMatchObject({ id: customer.id, name: 'Old Name', type: 'person' });
      const updated = await update(customer.id, { name: 'New Name', address: 'Mirpur, Dhaka' });
      expect(updated.status).toBe(200);
      expect(updated.body).toMatchObject({ name: 'New Name', address: 'Mirpur, Dhaka' });
      expect((await update(customer.id, { name: null })).status).toBe(422);
      const missing = '0194f000-0000-7000-8000-000000000000';
      expect((await getOne(missing)).status).toBe(404);
      expect((await getOne('not-a-uuid')).status).toBe(404);
      expect((await update(missing, { name: 'X' })).status).toBe(404);
      expect((await addContact(missing, { kind: 'call', note: 'Hi' })).status).toBe(404);
    });

    it('refuses customer details that are too long', async () => {
      const longAddress = await add({
        name: 'Long Address School',
        type: 'school',
        phone: '01711000005',
        address: 'a'.repeat(301),
      });
      expect(longAddress.status).toBe(422);
      expect(longAddress.body.errors).toEqual([{ field: 'address', code: 'TOO_LONG', message: expect.any(String) }]);
      const longContactPerson = await add({
        name: 'Long Contact School',
        type: 'school',
        phone: '01711000006',
        contact_person: 'b'.repeat(121),
      });
      expect(longContactPerson.status).toBe(422);
      expect(longContactPerson.body.errors).toEqual([
        { field: 'contact_person', code: 'TOO_LONG', message: expect.any(String) },
      ]);
      const customer = await createCustomer(t, 'shop', 'Note Limit Shop');
      const longNote = await addContact(customer.id, { kind: 'call', note: 'c'.repeat(1001) });
      expect(longNote.status).toBe(422);
      expect(longNote.body.errors).toEqual([{ field: 'note', code: 'TOO_LONG', message: expect.any(String) }]);
    });

    it('keeps the owner when a customer becomes a school', async () => {
      const tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Ahmed', trained: false });
      const customer = await createCustomer(t, 'person', 'Growing Reader');
      const order = await createEnquiry(t, { customerId: customer.id, owner: tanvir, createdBy: tanvir });
      const changed = await update(customer.id, { type: 'school' });
      expect(changed.status).toBe(200);
      expect(changed.body.type).toBe('school');
      const [after] = await t.db.select().from(enquiries).where(eq(enquiries.id, order.id));
      expect(after.ownerId).toBe(tanvir.id);
    });
  });

  describe('A2 Find a customer and see their history', () => {
    it('finds a customer by a Bangla name', async () => {
      await add({ name: 'রহমান স্টোর', type: 'shop', phone: '01811000099' });
      const byName = await t.http.get(`/api/v1/customers?q=${encodeURIComponent('রহমান')}`).set(salesperson.auth);
      expect(byName.status).toBe(200);
      expect(byName.body.data.map((row: { name: string }) => row.name)).toContain('রহমান স্টোর');
      const byPhone = await t.http.get('/api/v1/customers?q=01811000099&type=shop').set(salesperson.auth);
      expect(byPhone.status).toBe(200);
      expect(byPhone.body.data).toHaveLength(1);
    });

    it('finds a customer by phone with or without dashes and the country code', async () => {
      await add({ name: 'Dashed Books', type: 'shop', phone: '01911-000077' });
      await add({ name: 'Plain Books', type: 'shop', phone: '+8801911000078' });
      const names = async (q: string) => {
        const res = await t.http.get('/api/v1/customers').query({ q }).set(salesperson.auth);
        return res.body.data.map((row: { name: string }) => row.name);
      };
      for (const q of ['01911000077', '01911-000077', '+880 1911 000077', '000077']) {
        expect(await names(q)).toEqual(['Dashed Books']);
      }
      expect(await names('01911-000078')).toEqual(['Plain Books']);
      expect(await names('01911')).toEqual(['Dashed Books', 'Plain Books']);
      expect(await names('-')).toEqual([]);
      expect(await names('+880')).toEqual(['Plain Books']);
    });

    it("shows a customer's enquiries and contacts newest first", async () => {
      const customer = await createCustomer(t, 'school', 'History School');
      t.clock.set('2026-12-20T10:00:00+06:00');
      const firstOrder = await createEnquiry(t, {
        customerId: customer.id,
        owner: salesperson,
        createdBy: salesperson,
        title: 'First order',
      });
      t.clock.set('2026-12-21T10:00:00+06:00');
      const secondOrder = await createEnquiry(t, {
        customerId: customer.id,
        owner: salesperson,
        createdBy: salesperson,
        title: 'Second order',
      });
      await t.db.insert(contacts).values([
        {
          customerId: customer.id,
          kind: 'call',
          note: 'First call',
          byId: salesperson.id,
          at: dhakaInstant('2026-12-19', '09:00'),
        },
        {
          customerId: customer.id,
          kind: 'visit',
          note: 'Second visit',
          byId: salesperson.id,
          at: dhakaInstant('2026-12-20', '09:00'),
        },
        {
          customerId: customer.id,
          kind: 'email',
          note: 'Third email',
          byId: salesperson.id,
          at: dhakaInstant('2026-12-21', '09:00'),
        },
      ]);
      const res = await getOne(customer.id);
      expect(res.status).toBe(200);
      expect(res.body.enquiries.map((e: { id: string }) => e.id)).toEqual([secondOrder.id, firstOrder.id]);
      expect(res.body.enquiries[0]).toMatchObject({
        title: 'Second order',
        stage: 'new',
        estimated_value: 5_000,
        currency: 'BDT',
        owner: { id: salesperson.id, name: 'Rahim Mia' },
      });
      expect(res.body.contacts.map((c: { note: string }) => c.note)).toEqual([
        'Third email',
        'Second visit',
        'First call',
      ]);
    });

    it('logs a contact on the customer history', async () => {
      const customer = await createCustomer(t, 'school', 'Contact School');
      const res = await addContact(customer.id, { kind: 'call', note: 'Asked for class six list' });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        customer_id: customer.id,
        kind: 'call',
        note: 'Asked for class six list',
        by: { id: salesperson.id, name: 'Rahim Mia' },
      });
      const detail = await getOne(customer.id);
      expect(detail.body.contacts[0]).toMatchObject({ note: 'Asked for class six list' });
      const bad = await addContact(customer.id, { kind: 'fax', note: '' });
      expect(bad.status).toBe(422);
    });

    it('pages the customer list', async () => {
      const fresh = await createTestApp();
      try {
        const rep = await createEmployee(fresh, 'salesperson');
        for (let i = 1; i <= 200; i += 1) {
          await createCustomer(fresh, 'person', `Customer ${String(i).padStart(3, '0')}`);
        }
        const res = await fresh.http.get('/api/v1/customers?page=2&page_size=50&sort=name').set(rep.auth);
        expect(res.status).toBe(200);
        expect(res.body.meta).toEqual({ page: 2, page_size: 50, total: 200, total_pages: 4 });
        expect(res.body.data).toHaveLength(50);
        expect(res.body.data[0].name).toBe('Customer 051');
        expect(res.body.data[49].name).toBe('Customer 100');
      } finally {
        await fresh.close();
      }
    });
  });

  it('records customer and contact changes in the audit history without personal data', async () => {
    const events = await t.db.select().from(auditEvents).where(eq(auditEvents.actorId, salesperson.id));
    expect(new Set(events.map((event) => `${event.entity} ${event.action}`))).toEqual(
      new Set(['customer created', 'customer updated', 'customer contact_logged']),
    );
    expect(JSON.stringify(events)).not.toMatch(/Udayan|01711|Asked for class six/);
  });
});
