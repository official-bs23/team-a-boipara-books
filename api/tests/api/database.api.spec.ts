import { eq } from 'drizzle-orm';
import { violatedConstraint } from '../../src/common/errors';
import { inTransaction } from '../../src/database/database';
import { attendance, enquiries, enquiryOwnerHistory, followUps, leaveRequests } from '../../src/database/schema';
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

/** The rules in data-model.md hold even when the code above the database has a mistake. */
describe('rules the database keeps', () => {
  let t: TestApp;
  let nusrat: Person;

  beforeAll(async () => {
    t = await createTestApp();
    nusrat = await createEmployee(t, 'salesperson');
  });
  afterAll(() => t.close());

  const constraintOf = async (write: PromiseLike<unknown>): Promise<string | undefined> => {
    try {
      await write;
      return 'saved';
    } catch (error) {
      return violatedConstraint(error);
    }
  };

  it('keeps every open enquiry with an owner or waiting, and closed ones complete', async () => {
    const { id } = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
    const set = (values: Partial<typeof enquiries.$inferInsert>) =>
      constraintOf(t.db.update(enquiries).set(values).where(eq(enquiries.id, id)));
    const closedAt = t.clock.now();
    expect(await set({ ownerId: null })).toBe('ck_enquiries_owner_or_waiting');
    expect(await set({ waiting: true })).toBe('ck_enquiries_owner_or_waiting');
    expect(await set({ stage: 'won' })).toBe('ck_enquiries_closed_at');
    expect(await set({ stage: 'lost', closedAt })).toBe('ck_enquiries_lost_reason');
    expect(await set({ stage: 'lost', closedAt, lostReason: 'other', lostNote: ' ' })).toBe('ck_enquiries_lost_note');
    expect(await set({ estimatedValue: -1 })).toBe('ck_enquiries_estimated_value');
    expect(await set({ stage: 'lost', closedAt, lostReason: 'other', lostNote: 'Moved abroad' })).toBe('saved');
  });

  it('allows one pending follow-up per enquiry', async () => {
    const { id } = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
    const second = { enquiryId: id, ownerId: nusrat.id, dueOn: '2026-12-23', createdAt: t.clock.now() };
    expect(await constraintOf(t.db.insert(followUps).values(second))).toBe('uq_follow_ups_one_pending');
  });

  it('refuses overlapping shifts and allows back-to-back ones', async () => {
    await createShift(t, nusrat, '2026-12-22', '09:00', '13:00');
    expect(await constraintOf(createShift(t, nusrat, '2026-12-22', '12:30', '17:00'))).toBe(
      'ex_roster_entries_overlap',
    );
    expect(await constraintOf(createShift(t, nusrat, '2026-12-22', '13:00', '17:00'))).toBe('saved');
    expect(await constraintOf(createShift(t, nusrat, '2026-12-23', '17:00', '09:00'))).toMatch(/overlap|times/);
  });

  it('refuses overlapping leave unless the other leave was refused or cancelled', async () => {
    await createLeave(t, nusrat, '2026-12-27', '2026-12-29', 'pending');
    expect(await constraintOf(createLeave(t, nusrat, '2026-12-29', '2026-12-30'))).toBe('ex_leave_requests_overlap');
    await t.db.update(leaveRequests).set({ status: 'refused' });
    expect(await constraintOf(createLeave(t, nusrat, '2026-12-29', '2026-12-30'))).toBe('saved');
  });

  it('allows one check-in per person per day, and no check-out before it', async () => {
    const { id } = await checkIn(t, nusrat, '09:00');
    expect(await constraintOf(checkIn(t, nusrat, '10:00'))).toBe('uq_attendance_employee_id_work_date');
    const early = { checkOutAt: new Date('2026-12-22T02:00:00Z') };
    expect(await constraintOf(t.db.update(attendance).set(early).where(eq(attendance.id, id)))).toBe(
      'ck_attendance_times',
    );
  });

  it('keeps the owner history append-only', async () => {
    const { id } = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
    await t.db
      .insert(enquiryOwnerHistory)
      .values({ enquiryId: id, toOwnerId: nusrat.id, reason: 'created', actorId: nusrat.id, at: t.clock.now() });
    const refusal = { cause: { message: 'enquiry_owner_history can only be added to' } };
    await expect(t.db.update(enquiryOwnerHistory).set({ reason: 'manual' })).rejects.toMatchObject(refusal);
    await expect(t.db.delete(enquiryOwnerHistory)).rejects.toMatchObject(refusal);
  });

  it('saves all of a transaction or none, and tries again after a deadlock', async () => {
    const before = await t.db.$count(enquiries);
    const failing = inTransaction(t.db, async (tx) => {
      const { id } = await createCustomer({ ...t, db: tx as unknown as TestApp['db'] });
      await tx.insert(enquiries).values({
        customerId: id,
        title: 'Never saved',
        estimatedValue: 1,
        source: 'shop',
        ownerId: nusrat.id,
        createdBy: nusrat.id,
        createdAt: t.clock.now(),
      });
      throw new Error('stop');
    });
    await expect(failing).rejects.toThrow('stop');
    expect(await t.db.$count(enquiries)).toBe(before);

    let tries = 0;
    const deadlock = Object.assign(new Error('deadlock'), { code: '40P01' });
    const result = await inTransaction(t.db, async () => {
      tries += 1;
      if (tries < 3) throw deadlock;
      return 'done';
    });
    expect([result, tries]).toEqual(['done', 3]);
    await expect(inTransaction(t.db, () => Promise.reject(deadlock))).rejects.toThrow('deadlock');
  });
});
