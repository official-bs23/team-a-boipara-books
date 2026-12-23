import { and, eq } from 'drizzle-orm';
import { SettingsService } from '../../src/employees/settings.service';
import { auditEvents, employees, leaveRequests, rosterEntries } from '../../src/database/schema';
import { createEmployee, createEnquiry, createLeave, createShift, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

describe('employees and settings', () => {
  let t: TestApp;
  let owner: Person;
  let manager: Person;

  beforeAll(async () => {
    t = await createTestApp();
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
  });
  afterAll(() => t.close());

  const newEmployee = (change: object = {}) => ({
    name: 'Rahim Mia',
    department: 'Sales',
    role: 'salesperson',
    email: 'rahim@boipara.test',
    password: 'a-long-password',
    trained_for_schools: true,
    ...change,
  });
  const add = (body: object, by = owner) => t.http.post('/api/v1/employees').set(by.auth).send(body);
  const change = (id: string, body: object, by = owner) =>
    t.http.patch(`/api/v1/employees/${id}`).set(by.auth).send(body);
  const deactivate = (id: string, by = owner) => t.http.post(`/api/v1/employees/${id}/deactivate`).set(by.auth);

  describe('C2 Manage employees', () => {
    it('creates an employee and stores only a password hash', async () => {
      const res = await add(newEmployee());
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        name: 'Rahim Mia',
        role: 'salesperson',
        trained_for_schools: true,
        yearly_leave_days: 20,
        active: true,
        created_at: '2026-12-22T11:00:00.000+06:00',
      });
      expect(JSON.stringify(res.body)).not.toMatch(/password/);
      const [row] = await t.db.select().from(employees).where(eq(employees.id, res.body.id));
      expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('refuses employee changes to the manager', async () => {
      const someone = await createEmployee(t, 'staff');
      const answers = [
        await add(newEmployee({ email: 'other@boipara.test' }), manager),
        await change(someone.id, { department: 'Store' }, manager),
        await deactivate(someone.id, manager),
        await t.http.get('/api/v1/employees').set(someone.auth),
      ];
      expect(answers.map((res) => res.status)).toEqual([403, 403, 403, 403]);
      expect((await t.http.get('/api/v1/employees').set(manager.auth)).status).toBe(200);
    });

    it('refuses a duplicate login email', async () => {
      const res = await add(newEmployee({ email: 'RAHIM@boipara.test' }));
      expect([res.status, res.body.code]).toEqual([409, 'EMAIL_TAKEN']);
      const other = await createEmployee(t, 'staff');
      expect((await change(other.id, { email: 'rahim@boipara.test' })).body.code).toBe('EMAIL_TAKEN');
    });

    it('allows the school training flag only for salespeople', async () => {
      const created = await add(newEmployee({ role: 'staff', email: 'staff@boipara.test' }));
      expect(created.status).toBe(422);
      expect(created.body.errors).toEqual([
        { field: 'trained_for_schools', code: 'ONLY_FOR_SALESPEOPLE', message: expect.any(String) },
      ]);
      const cashier = await createEmployee(t, 'staff');
      expect((await change(cashier.id, { trained_for_schools: true })).status).toBe(422);
      const trained = await createEmployee(t, 'salesperson', { trained: true });
      const moved = await change(trained.id, { role: 'staff' });
      expect(moved.body).toMatchObject({ role: 'staff', trained_for_schools: false });
    });

    it('refuses to deactivate a salesperson with open enquiries', async () => {
      const nusrat = await createEmployee(t, 'salesperson');
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      const refused = [await deactivate(nusrat.id), await change(nusrat.id, { role: 'staff' })];
      expect(refused.map((res) => [res.status, res.body.code])).toEqual([
        [409, 'HAS_OPEN_ENQUIRIES'],
        [409, 'HAS_OPEN_ENQUIRIES'],
      ]);
      const free = await createEmployee(t, 'salesperson');
      await createEnquiry(t, { owner: free, createdBy: free, stage: 'won' });
      const done = await deactivate(free.id);
      expect([done.status, done.body.active]).toEqual([200, false]);
      expect((await deactivate(free.id)).status).toBe(200);
      expect(order.ownerId).toBe(nusrat.id);
    });

    it('removes coming shifts and pending leave when an employee is deactivated', async () => {
      const cashier = await createEmployee(t, 'staff');
      const colleague = await createEmployee(t, 'staff');
      const lastWeek = await createShift(t, cashier, '2026-12-15', '09:00', '15:00');
      const today = await createShift(t, cashier, '2026-12-22', '15:00', '21:00');
      const tomorrow = await createShift(t, cashier, '2026-12-23', '09:00', '15:00');
      const others = await createShift(t, colleague, '2026-12-23', '09:00', '15:00');
      const pending = await createLeave(t, cashier, '2026-12-27', '2026-12-27', 'pending');
      const approved = await createLeave(t, cashier, '2026-12-28', '2026-12-28');
      const othersLeave = await createLeave(t, colleague, '2026-12-27', '2026-12-27', 'pending');

      expect((await deactivate(cashier.id)).status).toBe(200);

      const shifts = (await t.db.select().from(rosterEntries)).map(({ id }) => id);
      expect(shifts.sort()).toEqual([lastWeek.id, others.id].sort());
      const leave = new Map((await t.db.select().from(leaveRequests)).map((row) => [row.id, row]));
      expect(leave.get(pending.id)).toMatchObject({ status: 'cancelled', daysTaken: 0 });
      expect(leave.get(approved.id)?.status).toBe('approved');
      expect(leave.get(othersLeave.id)?.status).toBe('pending');
      for (const [entityId, action] of [
        [today.id, 'removed'],
        [tomorrow.id, 'removed'],
        [pending.id, 'cancelled'],
      ]) {
        const row = and(eq(auditEvents.entityId, entityId), eq(auditEvents.action, action));
        expect(await t.db.$count(auditEvents, and(row, eq(auditEvents.actorId, owner.id)))).toBe(1);
      }
    });

    it('does not let the owner lock themselves out', async () => {
      const answers = [await deactivate(owner.id), await change(owner.id, { role: 'staff' })];
      expect(answers.map((res) => res.body.code)).toEqual(['OWN_ACCOUNT', 'OWN_ACCOUNT']);
      expect((await change(owner.id, { department: 'Head office' })).status).toBe(200);
    });

    it('names every bad field and answers 404 for an unknown employee', async () => {
      const res = await add({ role: 'boss', email: 'x', password: 'short', yearly_leave_days: 41 });
      expect(res.body.errors.map((error: { field: string; code: string }) => [error.field, error.code])).toEqual([
        ['name', 'REQUIRED'],
        ['department', 'REQUIRED'],
        ['role', 'NOT_ALLOWED'],
        ['email', 'INVALID'],
        ['password', 'TOO_SHORT'],
        ['yearly_leave_days', 'OUT_OF_RANGE'],
      ]);
      expect((await change(manager.id, { name: null })).status).toBe(422);
      expect((await add(newEmployee({ email: 'n@boipara.test', trained_for_schools: null }))).status).toBe(422);
      const unknown = [await change('not-an-id', {}), await deactivate('0194f000-0000-7000-8000-000000000000')];
      expect(unknown.map((res) => res.status)).toEqual([404, 404]);
    });

    it('filters, searches in Bangla, sorts and pages the list', async () => {
      await createEmployee(t, 'staff', { name: 'শিরিন আক্তার' });
      const get = (query: string) => t.http.get(`/api/v1/employees?${query}`).set(owner.auth);
      const found = await get(`q=${encodeURIComponent('আক্তার')}`);
      expect(found.body.data.map((person: Person) => person.name)).toEqual(['শিরিন আক্তার']);
      const inactive = await get('active=false&role=salesperson');
      expect(inactive.body.meta).toEqual({ page: 1, page_size: 20, total: 1, total_pages: 1 });
      const page = await get('sort=-name&page_size=2&page=2');
      expect(page.body.data).toHaveLength(2);
      expect((await get('sort=email')).body.errors[0]).toMatchObject({ field: 'sort', code: 'NOT_ALLOWED' });
      expect((await get('active=maybe')).status).toBe(422);
    });
  });

  describe('C3 Set the open orders cap', () => {
    it('uses the open orders cap set by the owner', async () => {
      const settings = t.get(SettingsService);
      expect((await t.http.get('/api/v1/settings').set(owner.auth)).body).toEqual({ open_orders_cap: 15 });
      for (const cap of [12, 10]) {
        const res = await t.http.patch('/api/v1/settings').set(owner.auth).send({ open_orders_cap: cap });
        expect([res.status, res.body]).toEqual([200, { open_orders_cap: cap }]);
      }
      expect(await t.tx((tx) => settings.openOrdersCap(tx))).toBe(10);
      expect((await t.http.get('/api/v1/settings').set(manager.auth)).status).toBe(403);
    });

    it('rejects a cap below 1', async () => {
      const res = await t.http.patch('/api/v1/settings').set(owner.auth).send({ open_orders_cap: 0 });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([expect.objectContaining({ field: 'open_orders_cap', code: 'OUT_OF_RANGE' })]);
    });
  });

  it('adds employee and settings changes to the history without names or emails', async () => {
    const events = await t.db.select().from(auditEvents).where(eq(auditEvents.actorId, owner.id));
    expect(new Set(events.map((event) => `${event.entity} ${event.action}`))).toEqual(
      new Set([
        'employee created',
        'employee updated',
        'employee deactivated',
        'roster_entry removed',
        'leave_request cancelled',
        'setting updated',
      ]),
    );
    expect(events.at(-1)).toMatchObject({ before: { open_orders_cap: 12 }, after: { open_orders_cap: 10 } });
    expect(JSON.stringify(events)).not.toMatch(/Rahim|boipara\.test/);
  });
});
