import { eq } from 'drizzle-orm';
import { employees } from '../../src/database/schema';
import { ReportJson } from '../../src/reports/reports.service';
import { createCustomer, createEmployee, createEnquiry, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

const NOTHING = { won_count: 0, won_value: 0, lost_count: 0, lost_by_reason: {}, open_count: 0 };

/** One story from November to 22 December 2026, played once; the tests only read it. */
describe('B3 Read the monthly report', () => {
  let t: TestApp;
  let manager: Person;
  let rahim: Person;
  let tanvir: Person;
  let gone: Person;
  let staff: Person;

  const read = (by: Person, month?: string) => t.http.get('/api/v1/reports/enquiries').query({ month }).set(by.auth);
  const report = async (by: Person, month?: string): Promise<ReportJson> => {
    const res = await read(by, month);
    expect(res.status).toBe(200);
    return res.body;
  };
  const numbersOf = ({ rows }: ReportJson, person: Person) => {
    const row = rows.find(({ employee }) => employee.id === person.id);
    if (!row) return undefined;
    const { employee: _, ...numbers } = row;
    return numbers;
  };

  beforeAll(async () => {
    t = await createTestApp('2026-11-10T11:00:00+06:00');
    manager = await createEmployee(t, 'manager', { name: 'Shirin Akter' });
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia' });
    tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Ahmed' });
    gone = await createEmployee(t, 'salesperson', { name: 'Kamal Uddin' });
    staff = await createEmployee(t, 'staff');

    await createEnquiry(t, { owner: gone, createdBy: gone, stage: 'won', taka: 7_000 });
    const customer = await createCustomer(t);
    const moved = await t.http.post('/api/v1/enquiries').set(rahim.auth).send({
      customer_id: customer.id,
      title: 'Open in November, moved in December',
      estimated_value: 10_000,
      source: 'phone',
      first_follow_up_on: '2026-11-11',
    });

    t.clock.set('2026-11-30T23:30:00+06:00');
    await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'won', taka: 1_000 });
    t.clock.set('2026-12-01T00:30:00+06:00');
    await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'won', taka: 100_000 });

    t.clock.set('2026-12-22T11:00:00+06:00');
    await t.http
      .patch(`/api/v1/enquiries/${moved.body.id}/owner`)
      .set(manager.auth)
      .send({ owner_id: tanvir.id })
      .expect(200);
    await t.db.update(employees).set({ active: false }).where(eq(employees.id, gone.id));
    await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'won', taka: 50_000 });
    await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'lost' });
    for (let i = 0; i < 3; i++) await createEnquiry(t, { owner: rahim, createdBy: rahim });
    await createEnquiry(t, { owner: manager, createdBy: manager });
    await createEnquiry(t, { createdBy: manager });
  });
  afterAll(() => t.close());

  it('reports won, lost and open enquiries per salesperson', async () => {
    const december = await report(manager, '2026-12');
    expect(december).toMatchObject({ month: '2026-12', currency: 'BDT' });
    expect(december.rows.map(({ employee }) => employee)).toEqual([
      { id: rahim.id, name: 'Rahim Mia', role: 'salesperson' },
      { id: tanvir.id, name: 'Tanvir Ahmed', role: 'salesperson' },
      { id: manager.id, name: 'Shirin Akter', role: 'manager' },
    ]);
    expect(numbersOf(december, rahim)).toEqual({
      won_count: 2,
      won_value: 150_000,
      lost_count: 1,
      lost_by_reason: { price: 1 },
      open_count: 3,
    });
    expect(numbersOf(december, tanvir)).toEqual({ ...NOTHING, open_count: 1 });
    expect(await report(manager)).toEqual(december);
  });

  it('counts a win by its Dhaka month', async () => {
    expect(numbersOf(await report(manager, '2026-11'), rahim)).toMatchObject({ won_count: 1, won_value: 1_000 });
    expect(numbersOf(await report(manager, '2026-12'), rahim)).toMatchObject({ won_count: 2, won_value: 150_000 });
  });

  it('counts an open enquiry for who held it at the end of a past month', async () => {
    const november = await report(manager, '2026-11');
    expect(numbersOf(november, rahim)).toMatchObject({ open_count: 1 });
    expect(numbersOf(november, tanvir)).toEqual(NOTHING);
    expect(november.unowned).toEqual(NOTHING);
  });

  it('shows a salesperson only their own report row', async () => {
    const own = await report(tanvir, '2026-12');
    expect(own.rows).toEqual([
      { employee: { id: tanvir.id, name: 'Tanvir Ahmed', role: 'salesperson' }, ...NOTHING, open_count: 1 },
    ]);
    expect([own.unowned, own.team]).toEqual([null, null]);
    expect((await read(staff)).status).toBe(403);
  });

  it.each(['2026-13', '2026-1', '1999-12', 'december', ''])('rejects an invalid report month %j', async (month) => {
    const res = await read(manager, month);
    expect([res.status, res.body.errors[0].field]).toEqual([422, 'month']);
  });

  it('adds unowned and manager enquiries to the team total', async () => {
    const december = await report(manager, '2026-12');
    expect(december.unowned).toEqual({ ...NOTHING, open_count: 1 });
    expect(numbersOf(december, manager)).toEqual({ ...NOTHING, open_count: 1 });
    expect(december.team).toEqual({
      won_count: 2,
      won_value: 150_000,
      lost_count: 1,
      lost_by_reason: { price: 1 },
      open_count: 6,
    });
  });

  it('refuses a report for a future month', async () => {
    const res = await read(manager, '2027-01');
    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual([expect.objectContaining({ field: 'month', code: 'IN_THE_FUTURE' })]);
  });

  it('reports someone who has left only in months with numbers', async () => {
    expect(numbersOf(await report(manager, '2026-11'), gone)).toEqual({ ...NOTHING, won_count: 1, won_value: 7_000 });
    expect(numbersOf(await report(manager, '2026-12'), gone)).toBeUndefined();
  });
});
