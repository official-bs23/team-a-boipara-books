import { eq } from 'drizzle-orm';
import { enquiryOwnerHistory, followUps, notifications } from '../../src/database/schema';
import { createCustomer, createEmployee, createEnquiry, createLeave, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

describe('enquiries', () => {
  let t: TestApp;
  let owner: Person;
  let manager: Person;
  let rahim: Person;
  let tanvir: Person;
  let staff: Person;

  beforeAll(async () => {
    t = await createTestApp();
    owner = await createEmployee(t, 'owner', { name: 'Farhana Kabir' });
    manager = await createEmployee(t, 'manager', { name: 'Kamal Uddin' });
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
    tanvir = await createEmployee(t, 'salesperson', { name: 'Tanvir Ahmed', trained: false });
    staff = await createEmployee(t, 'staff', { name: 'Jamal Hossain' });
  });
  afterAll(() => t.close());

  const create = (body: object, by = rahim) => t.http.post('/api/v1/enquiries').set(by.auth).send(body);
  const getOne = (id: string, by = rahim) => t.http.get(`/api/v1/enquiries/${id}`).set(by.auth);
  const list = (qs = '', by = rahim) => t.http.get(`/api/v1/enquiries${qs ? `?${qs}` : ''}`).set(by.auth);
  const setStage = (id: string, body: object, by = rahim) =>
    t.http.patch(`/api/v1/enquiries/${id}/stage`).set(by.auth).send(body);

  describe('A3 Record an enquiry with its first follow-up', () => {
    it('creates an enquiry owned by me with one pending follow-up', async () => {
      const school = await createCustomer(t, 'school', 'Udayan School');
      const res = await create({
        customer_id: school.id,
        title: '300 class-six textbooks',
        estimated_value: 120_000,
        source: 'phone',
        first_follow_up_on: '2026-12-27',
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        customer_id: school.id,
        title: '300 class-six textbooks',
        estimated_value: 120_000,
        currency: 'BDT',
        stage: 'new',
        owner: { id: rahim.id, name: 'Rahim Mia' },
        waiting: false,
        next_follow_up_on: '2026-12-27',
      });
      const rows = await t.db.select().from(followUps).where(eq(followUps.enquiryId, res.body.id));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ ownerId: rahim.id, dueOn: '2026-12-27', status: 'pending' });
    });

    it('names a value that is too high and a weekend date in one answer', async () => {
      const customer = await createCustomer(t, 'shop');
      const res = await create({
        customer_id: customer.id,
        title: 'Two mistakes',
        estimated_value: 1_000_000_000,
        source: 'shop',
        first_follow_up_on: '2026-12-26',
      });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([
        { field: 'estimated_value', code: 'OUT_OF_RANGE', message: expect.any(String) },
        { field: 'first_follow_up_on', code: 'NOT_A_WORKING_DAY', message: expect.any(String) },
      ]);
    });

    it('refuses a first follow-up on a Friday or Saturday', async () => {
      const customer = await createCustomer(t, 'shop');
      const friday = await create({
        customer_id: customer.id,
        title: 'Weekend order',
        estimated_value: 5_000,
        source: 'shop',
        first_follow_up_on: '2026-12-25',
      });
      expect(friday.status).toBe(422);
      expect(friday.body.errors).toEqual([
        { field: 'first_follow_up_on', code: 'NOT_A_WORKING_DAY', message: expect.any(String) },
      ]);
      const past = await create({
        customer_id: customer.id,
        title: 'Past follow-up',
        estimated_value: 5_000,
        source: 'shop',
        first_follow_up_on: '2026-12-21',
      });
      expect(past.status).toBe(422);
      expect(past.body.errors[0]).toMatchObject({ field: 'first_follow_up_on', code: 'IN_THE_PAST' });
    });

    it('rejects an enquiry without a customer with 422 naming customer_id', async () => {
      const res = await create({
        title: 'Missing customer',
        estimated_value: 1_000,
        source: 'shop',
        first_follow_up_on: '2026-12-27',
      });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([{ field: 'customer_id', code: 'REQUIRED', message: expect.any(String) }]);
    });

    it("answers 404 for another salesperson's enquiry", async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim });
      expect((await getOne(order.id, tanvir)).status).toBe(404);
      expect((await setStage(order.id, { stage: 'quotation' }, tanvir)).status).toBe(404);
      expect((await getOne(order.id, manager)).status).toBe(200);
      expect((await getOne(order.id, staff)).status).toBe(403);
    });

    it('lets the manager create an enquiry for a chosen salesperson', async () => {
      const school = await createCustomer(t, 'school', 'Manager School');
      const res = await create(
        {
          customer_id: school.id,
          title: 'Manager assigned order',
          estimated_value: 50_000,
          source: 'phone',
          first_follow_up_on: '2026-12-27',
          owner_id: rahim.id,
        },
        manager,
      );
      expect(res.status).toBe(201);
      expect(res.body.owner).toEqual({ id: rahim.id, name: 'Rahim Mia' });
      const history = await t.db
        .select()
        .from(enquiryOwnerHistory)
        .where(eq(enquiryOwnerHistory.enquiryId, res.body.id));
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({ toOwnerId: rahim.id, reason: 'created', actorId: manager.id });
      const notices = await t.db.select().from(notifications).where(eq(notifications.recipientId, rahim.id));
      expect(notices.some((n) => n.kind === 'order_moved')).toBe(true);
    });

    it('requires owner_id when a manager or owner creates an enquiry', async () => {
      const customer = await createCustomer(t, 'person');
      const res = await create(
        {
          customer_id: customer.id,
          title: 'No owner',
          estimated_value: 2_000,
          source: 'shop',
          first_follow_up_on: '2026-12-27',
        },
        manager,
      );
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([{ field: 'owner_id', code: 'REQUIRED', message: expect.any(String) }]);
    });

    it('refuses creating an enquiry for an ineligible salesperson', async () => {
      const school = await createCustomer(t, 'school', 'Trained Only School');
      const untrained = await create(
        {
          customer_id: school.id,
          title: 'School order for untrained',
          estimated_value: 20_000,
          source: 'phone',
          first_follow_up_on: '2026-12-27',
          owner_id: tanvir.id,
        },
        manager,
      );
      expect([untrained.status, untrained.body.code]).toEqual([409, 'OWNER_NOT_ELIGIBLE']);
      const onLeaveRep = await createEmployee(t, 'salesperson', { trained: true });
      await createLeave(t, onLeaveRep, '2026-12-22', '2026-12-23', 'approved');
      const away = await create(
        {
          customer_id: school.id,
          title: 'Away rep order',
          estimated_value: 20_000,
          source: 'phone',
          first_follow_up_on: '2026-12-27',
          owner_id: onLeaveRep.id,
        },
        owner,
      );
      expect([away.status, away.body.code]).toEqual([409, 'OWNER_NOT_ELIGIBLE']);
      const left = await createEmployee(t, 'salesperson', { trained: true, active: false });
      const gone = await create(
        {
          customer_id: school.id,
          title: 'Order for someone who left',
          estimated_value: 20_000,
          source: 'phone',
          first_follow_up_on: '2026-12-27',
          owner_id: left.id,
        },
        manager,
      );
      expect([gone.status, gone.body.code]).toEqual([409, 'OWNER_NOT_ELIGIBLE']);
      const unknown = await create(
        {
          customer_id: school.id,
          title: 'Unknown owner',
          estimated_value: 20_000,
          source: 'phone',
          first_follow_up_on: '2026-12-27',
          owner_id: '0194f000-0000-7000-8000-000000000099',
        },
        manager,
      );
      expect(unknown.status).toBe(422);
      expect(unknown.body.errors[0]).toMatchObject({ field: 'owner_id', code: 'INVALID' });
    });

    it('refuses owner_id from a salesperson creating an enquiry', async () => {
      const customer = await createCustomer(t, 'person');
      const res = await create(
        {
          customer_id: customer.id,
          title: 'Self assigned with owner_id',
          estimated_value: 2_000,
          source: 'shop',
          first_follow_up_on: '2026-12-27',
          owner_id: tanvir.id,
        },
        rahim,
      );
      expect(res.status).toBe(403);
    });

    it('refuses an unknown customer or a value that is too large', async () => {
      const unknownCustomer = await create({
        customer_id: '0194f000-0000-7000-8000-000000000088',
        title: 'Ghost customer',
        estimated_value: 1_000,
        source: 'phone',
        first_follow_up_on: '2026-12-27',
      });
      expect(unknownCustomer.status).toBe(422);
      expect(unknownCustomer.body.errors[0]).toMatchObject({ field: 'customer_id', code: 'INVALID' });
      const customer = await createCustomer(t, 'shop');
      const tooLarge = await create({
        customer_id: customer.id,
        title: 'Billion taka books',
        estimated_value: 1_000_000_000,
        source: 'phone',
        first_follow_up_on: '2026-12-27',
      });
      expect(tooLarge.status).toBe(422);
      expect(tooLarge.body.errors[0]).toMatchObject({ field: 'estimated_value', code: 'OUT_OF_RANGE' });
    });

    it('lets a salesperson at the cap record a new enquiry', async () => {
      const busy = await createEmployee(t, 'salesperson');
      const customer = await createCustomer(t, 'person');
      for (let i = 0; i < 15; i += 1) {
        await createEnquiry(t, { customerId: customer.id, owner: busy, createdBy: busy });
      }
      const res = await create(
        {
          customer_id: customer.id,
          title: 'Order 16',
          estimated_value: 3_000,
          source: 'shop',
          first_follow_up_on: '2026-12-27',
        },
        busy,
      );
      expect(res.status).toBe(201);
      expect(res.body.owner.id).toBe(busy.id);
    });

    it('starts the owner history of a new enquiry', async () => {
      const customer = await createCustomer(t, 'shop');
      const res = await create({
        customer_id: customer.id,
        title: 'History check order',
        estimated_value: 4_000,
        source: 'online',
        first_follow_up_on: '2026-12-27',
      });
      expect(res.status).toBe(201);
      const history = await t.db
        .select()
        .from(enquiryOwnerHistory)
        .where(eq(enquiryOwnerHistory.enquiryId, res.body.id));
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({ fromOwnerId: null, toOwnerId: rahim.id, reason: 'created' });
    });

    it('creates a waiting book fair enquiry with next working day follow-up and owner notice', async () => {
      const school = await createCustomer(t, 'school', 'Book Fair School');
      const badDate = await create({
        customer_id: school.id,
        title: 'Fair with date',
        estimated_value: 5_000,
        source: 'book_fair',
        first_follow_up_on: '2026-12-27',
      });
      expect(badDate.status).toBe(422);
      const badOwner = await create({
        customer_id: school.id,
        title: 'Fair with owner',
        estimated_value: 5_000,
        source: 'book_fair',
        owner_id: rahim.id,
      });
      expect(badOwner.status).toBe(422);
      const res = await create({
        customer_id: school.id,
        title: 'Book fair textbooks',
        estimated_value: 15_000,
        source: 'book_fair',
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        owner: null,
        waiting: true,
        next_follow_up_on: '2026-12-23',
      });
      const ownerNotices = await t.db.select().from(notifications).where(eq(notifications.recipientId, owner.id));
      expect(ownerNotices.some((n) => n.kind === 'orders_waiting')).toBe(true);
    });
  });

  describe('A4 Move an enquiry through its stages', () => {
    it('moves a new enquiry to quotation', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, taka: 0 });
      const zero = await setStage(order.id, { stage: 'quotation' });
      expect(zero.status).toBe(422);
      expect(zero.body.errors[0]).toMatchObject({ field: 'estimated_value', code: 'OUT_OF_RANGE' });
      const res = await setStage(order.id, { stage: 'quotation', estimated_value: 120_000 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ stage: 'quotation', estimated_value: 120_000 });
    });

    it('closes the pending follow-up when an enquiry is won', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'quotation', taka: 80_000 });
      const res = await setStage(order.id, { stage: 'won' });
      expect(res.status).toBe(200);
      expect(res.body.stage).toBe('won');
      expect(res.body.closed_at).not.toBeNull();
      expect(res.body.next_follow_up_on).toBeNull();
      const [fu] = await t.db.select().from(followUps).where(eq(followUps.enquiryId, order.id));
      expect(fu.status).toBe('closed');
    });

    it('refuses a lost enquiry without a reason', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim });
      const res = await setStage(order.id, { stage: 'lost' });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([{ field: 'lost_reason', code: 'REQUIRED', message: expect.any(String) }]);
    });

    it('requires a note when the lost reason is other', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim });
      const res = await setStage(order.id, { stage: 'lost', lost_reason: 'other' });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual([{ field: 'lost_note', code: 'REQUIRED', message: expect.any(String) }]);
      const ok = await setStage(order.id, { stage: 'lost', lost_reason: 'other', lost_note: 'School postponed' });
      expect([ok.status, ok.body.stage]).toEqual([200, 'lost']);
    });

    it('refuses won straight from new', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'new' });
      const res = await setStage(order.id, { stage: 'won' });
      expect([res.status, res.body.code]).toEqual([409, 'INVALID_STAGE_CHANGE']);
    });

    it('keeps won and lost final', async () => {
      const order = await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'won' });
      const res = await setStage(order.id, { stage: 'lost', lost_reason: 'price' });
      expect([res.status, res.body.code]).toEqual([409, 'INVALID_STAGE_CHANGE']);
    });

    it('lets the manager close a waiting enquiry', async () => {
      const order = await createEnquiry(t, { createdBy: manager, stage: 'new' });
      const res = await setStage(order.id, { stage: 'lost', lost_reason: 'no_response' }, manager);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ stage: 'lost', waiting: false, owner: null });
      expect(res.body.closed_at).not.toBeNull();
    });
  });

  describe('A5 List enquiries with filters', () => {
    it('filters enquiries by stage and sorts by next follow-up', async () => {
      const fresh = await createTestApp();
      try {
        const mgr = await createEmployee(fresh, 'manager');
        const rep = await createEmployee(fresh, 'salesperson');
        const c = await createCustomer(fresh, 'shop');
        await createEnquiry(fresh, { customerId: c.id, owner: rep, createdBy: rep, stage: 'new', dueOn: '2026-12-23' });
        const late = await createEnquiry(fresh, {
          customerId: c.id,
          owner: rep,
          createdBy: rep,
          stage: 'quotation',
          dueOn: '2026-12-29',
        });
        const early = await createEnquiry(fresh, {
          customerId: c.id,
          owner: rep,
          createdBy: rep,
          stage: 'quotation',
          dueOn: '2026-12-24',
        });
        const res = await fresh.http
          .get(`/api/v1/enquiries?stage=quotation&customer_id=${c.id}&sort=next_follow_up`)
          .set(mgr.auth);
        expect(res.status).toBe(200);
        expect(res.body.data.map((e: { id: string }) => e.id)).toEqual([early.id, late.id]);
      } finally {
        await fresh.close();
      }
    });

    it("lists only a salesperson's own enquiries", async () => {
      const own = await createEnquiry(t, { owner: tanvir, createdBy: tanvir });
      await createEnquiry(t, { owner: rahim, createdBy: rahim });
      const res = await list('', tanvir);
      expect(res.status).toBe(200);
      expect(res.body.data.map((e: { id: string }) => e.id)).toEqual([own.id]);
    });

    it('refuses the owner filter to a salesperson', async () => {
      const res = await list(`owner_id=${rahim.id}`, tanvir);
      expect(res.status).toBe(403);
      expect((await list('', staff)).status).toBe(403);
    });
  });
});
