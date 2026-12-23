import { eq } from 'drizzle-orm';
import { followUps, notifications } from '../../src/database/schema';
import { createCustomer, createEmployee, createEnquiry, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

describe('follow-ups, manual owner change and enquiry history', () => {
  let t: TestApp;
  let manager: Person;
  let rahim: Person;
  let tanvir: Person;
  let staff: Person;

  beforeAll(async () => {
    t = await createTestApp();
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
    tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Ahmed', trained: false });
    staff = await createEmployee(t, 'staff', { name: 'Jamal Hossain' });
  });
  afterAll(() => t.close());

  const pendingFollowUpId = async (enquiryId: string) => {
    const [row] = await t.db.select({ id: followUps.id }).from(followUps).where(eq(followUps.enquiryId, enquiryId));
    return row.id;
  };

  describe('B1 Complete a follow-up and set the next one', () => {
    it('completes a follow-up and creates the next one', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, dueOn: '2026-12-22' });
      const fuId = await pendingFollowUpId(order.id);
      const res = await t.http
        .post(`/api/v1/follow-ups/${fuId}/complete`)
        .set(rahim.auth)
        .send({ outcome: 'Sent price list', next_follow_up_on: '2026-12-28' });
      expect(res.status).toBe(200);
      expect(res.body.completed).toMatchObject({ id: fuId, status: 'done', outcome: 'Sent price list' });
      expect(res.body.next).toMatchObject({ enquiry_id: order.id, due_on: '2026-12-28', status: 'pending' });
    });

    it('requires the next follow-up date on an open enquiry', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, dueOn: '2026-12-22' });
      const fuId = await pendingFollowUpId(order.id);
      const res = await t.http
        .post(`/api/v1/follow-ups/${fuId}/complete`)
        .set(rahim.auth)
        .send({ outcome: 'Called school' });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([{ field: 'next_follow_up_on', code: 'REQUIRED', message: expect.any(String) }]);
    });

    it('refuses a next follow-up on a weekend day', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, dueOn: '2026-12-22' });
      const fuId = await pendingFollowUpId(order.id);
      const res = await t.http
        .post(`/api/v1/follow-ups/${fuId}/complete`)
        .set(rahim.auth)
        .send({ outcome: 'Called', next_follow_up_on: '2026-12-26' });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([
        { field: 'next_follow_up_on', code: 'NOT_A_WORKING_DAY', message: expect.any(String) },
      ]);
      const past = await t.http
        .post(`/api/v1/follow-ups/${fuId}/complete`)
        .set(rahim.auth)
        .send({ outcome: 'Called', next_follow_up_on: '2026-12-22' });
      expect(past.status).toBe(422);
      expect(past.body.errors[0]).toMatchObject({ field: 'next_follow_up_on', code: 'IN_THE_PAST' });
    });

    it('refuses completing a follow-up that is already closed', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, dueOn: '2026-12-22' });
      const fuId = await pendingFollowUpId(order.id);
      expect(
        (
          await t.http
            .post(`/api/v1/follow-ups/${fuId}/complete`)
            .set(tanvir.auth)
            .send({ outcome: 'Not mine', next_follow_up_on: '2026-12-28' })
        ).status,
      ).toBe(404);
      await t.http
        .post(`/api/v1/follow-ups/${fuId}/complete`)
        .set(rahim.auth)
        .send({ outcome: 'First', next_follow_up_on: '2026-12-28' });
      const again = await t.http
        .post(`/api/v1/follow-ups/${fuId}/complete`)
        .set(rahim.auth)
        .send({ outcome: 'Second', next_follow_up_on: '2026-12-29' });
      expect([again.status, again.body.code]).toEqual([409, 'FOLLOW_UP_CLOSED']);
      expect(
        (
          await t.http
            .post(`/api/v1/follow-ups/${fuId}/complete`)
            .set(tanvir.auth)
            .send({ outcome: 'Still not mine', next_follow_up_on: '2026-12-29' })
        ).status,
      ).toBe(404);
    });

    it('lists my follow-ups due today or earlier', async () => {
      const fresh = await createTestApp();
      try {
        const rep1 = await createEmployee(fresh, 'salesperson');
        const rep2 = await createEmployee(fresh, 'salesperson');
        const yesterday = await createEnquiry(fresh, { owner: rep1, createdBy: rep1, dueOn: '2026-12-21' });
        const today = await createEnquiry(fresh, { owner: rep1, createdBy: rep1, dueOn: '2026-12-22' });
        await createEnquiry(fresh, { owner: rep1, createdBy: rep1, dueOn: '2026-12-23' });
        await createEnquiry(fresh, { owner: rep2, createdBy: rep2, dueOn: '2026-12-22' });
        const res = await fresh.http.get('/api/v1/follow-ups?due=today').set(rep1.auth);
        expect(res.status).toBe(200);
        expect(res.body.data.map((r: { enquiry_id: string }) => r.enquiry_id)).toEqual([yesterday.id, today.id]);
      } finally {
        await fresh.close();
      }
    });
  });

  describe('B2 See follow-ups two working days late', () => {
    it('lists a follow-up due Thursday as late on Monday', async () => {
      const fresh = await createTestApp();
      try {
        const mgr = await createEmployee(fresh, 'manager');
        const rep = await createEmployee(fresh, 'salesperson');
        fresh.clock.set('2026-12-21T10:00:00+06:00');
        const late = await createEnquiry(fresh, { owner: rep, createdBy: rep, dueOn: '2026-12-17' });
        const res = await fresh.http.get('/api/v1/follow-ups/late').set(mgr.auth);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0]).toMatchObject({ enquiry_id: late.id, working_days_late: 2 });
      } finally {
        await fresh.close();
      }
    });

    it('does not count Friday and Saturday as late days', async () => {
      const fresh = await createTestApp();
      try {
        const mgr = await createEmployee(fresh, 'manager');
        const rep = await createEmployee(fresh, 'salesperson');
        fresh.clock.set('2026-12-20T10:00:00+06:00');
        await createEnquiry(fresh, { owner: rep, createdBy: rep, dueOn: '2026-12-17' });
        const res = await fresh.http.get('/api/v1/follow-ups/late').set(mgr.auth);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveLength(0);
      } finally {
        await fresh.close();
      }
    });

    it('pages the late list, oldest first', async () => {
      const fresh = await createTestApp();
      try {
        const mgr = await createEmployee(fresh, 'manager');
        const ids: string[] = [];
        for (const dueOn of ['2026-12-20', '2026-12-16', '2026-12-17', '2026-12-21']) {
          ids.push((await createEnquiry(fresh, { createdBy: mgr, dueOn })).id);
        }
        const page = async (n: number) =>
          (await fresh.http.get(`/api/v1/follow-ups/late?page=${n}&page_size=2`).set(mgr.auth)).body;
        const [first, second] = [await page(1), await page(2)];
        expect(first.meta).toEqual({ page: 1, page_size: 2, total: 3, total_pages: 2 });
        expect([...first.data, ...second.data].map((r: { enquiry_id: string }) => r.enquiry_id)).toEqual([
          ids[1],
          ids[2],
          ids[0],
        ]);
      } finally {
        await fresh.close();
      }
    });

    it('sorts both lists and refuses a sort they do not know', async () => {
      for (const dueOn of ['2026-12-14', '2026-12-15']) {
        await createEnquiry(t, { owner: rahim, createdBy: rahim, dueOn });
      }
      for (const list of ['follow-ups', 'follow-ups/late']) {
        const get = (sort: string) => t.http.get(`/api/v1/${list}?page_size=100&sort=${sort}`).set(manager.auth);
        const days = (await get('-due_on')).body.data.map((row: { due_on: string }) => row.due_on);
        expect(new Set(days).size).toBeGreaterThan(1);
        expect(days).toEqual([...days].sort().reverse());
        const unknown = await get('customer');
        expect([unknown.status, unknown.body.errors[0].field]).toEqual([422, 'sort']);
      }
    });

    it('refuses the late list to a salesperson', async () => {
      expect((await t.http.get('/api/v1/follow-ups/late').set(rahim.auth)).status).toBe(403);
      expect((await t.http.get('/api/v1/follow-ups/late').set(staff.auth)).status).toBe(403);
    });

    it('lists a waiting order on the late list', async () => {
      const fresh = await createTestApp();
      try {
        const mgr = await createEmployee(fresh, 'manager');
        fresh.clock.set('2026-12-21T10:00:00+06:00');
        const waiting = await createEnquiry(fresh, { createdBy: mgr, dueOn: '2026-12-17' });
        const res = await fresh.http.get('/api/v1/follow-ups/late').set(mgr.auth);
        expect(res.status).toBe(200);
        expect(res.body.data[0]).toMatchObject({ enquiry_id: waiting.id, owner: null, working_days_late: 2 });
      } finally {
        await fresh.close();
      }
    });
  });

  describe('F7 Change an owner by hand and enquiry history', () => {
    it('gives a waiting order to a chosen salesperson', async () => {
      const school = await createCustomer(t, 'school', 'Waiting School');
      const order = await createEnquiry(t, { customerId: school.id, createdBy: manager, dueOn: '2026-12-24' });
      const res = await t.http
        .patch(`/api/v1/enquiries/${order.id}/owner`)
        .set(manager.auth)
        .send({ owner_id: rahim.id });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: order.id,
        owner: { id: rahim.id, name: 'Rahim Mia' },
        waiting: false,
        next_follow_up_on: '2026-12-24',
      });
      const history = await t.http.get(`/api/v1/enquiries/${order.id}/history`).set(manager.auth);
      expect(history.status).toBe(200);
      expect(history.body.data[0]).toMatchObject({
        kind: 'owner_changed',
        to_owner: { id: rahim.id, name: 'Rahim Mia' },
        reason: 'manual',
      });
      expect((await t.http.get(`/api/v1/enquiries/${order.id}/history`).set(tanvir.auth)).status).toBe(404);
      const notices = await t.db.select().from(notifications).where(eq(notifications.recipientId, rahim.id));
      expect(notices.some((n) => n.kind === 'order_moved')).toBe(true);
    });

    it('shows why an enquiry was lost in its history, without the note', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim });
      await t.http
        .patch(`/api/v1/enquiries/${order.id}/stage`)
        .set(rahim.auth)
        .send({ stage: 'lost', lost_reason: 'price', lost_note: 'Private remark' });
      const { body } = await t.http.get(`/api/v1/enquiries/${order.id}/history`).set(rahim.auth);
      expect(body.data[0]).toMatchObject({
        kind: 'stage_changed',
        before: { stage: 'new' },
        after: { stage: 'lost', lost_reason: 'price' },
        actor: { id: rahim.id, name: 'Rahim Mia' },
      });
      expect(JSON.stringify(body)).not.toContain('Private remark');
    });

    it('refuses giving a school order to an untrained salesperson', async () => {
      const school = await createCustomer(t, 'school', 'Trained School');
      const order = await createEnquiry(t, { customerId: school.id, createdBy: manager });
      const res = await t.http
        .patch(`/api/v1/enquiries/${order.id}/owner`)
        .set(manager.auth)
        .send({ owner_id: tanvir.id });
      expect([res.status, res.body.code]).toEqual([409, 'OWNER_NOT_ELIGIBLE']);
    });

    it('refuses an owner change to a salesperson', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim });
      const res = await t.http
        .patch(`/api/v1/enquiries/${order.id}/owner`)
        .set(rahim.auth)
        .send({ owner_id: tanvir.id });
      expect(res.status).toBe(403);
    });

    it('refuses changing the owner of a closed enquiry', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'won' });
      const res = await t.http
        .patch(`/api/v1/enquiries/${order.id}/owner`)
        .set(manager.auth)
        .send({ owner_id: tanvir.id });
      expect([res.status, res.body.code]).toEqual([409, 'ENQUIRY_CLOSED']);
    });
  });
});
