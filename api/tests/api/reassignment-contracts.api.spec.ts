import { asc, eq } from 'drizzle-orm';
import { uuidv7 } from '../../src/common/ids';
import { auditEvents, enquiries, enquiryOwnerHistory, followUps, notifications } from '../../src/database/schema';
import { OwnershipService } from '../../src/reassignment/ownership.service';
import { PresenceService } from '../../src/reassignment/presence.service';
import { ReassignmentService } from '../../src/reassignment/reassignment.service';
import { StallService } from '../../src/roster/stall.service';
import { checkIn, createEmployee, createEnquiry, createLeave, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

describe('contracts other modules use', () => {
  let t: TestApp;
  let presence: PresenceService;
  let ownership: OwnershipService;
  let manager: Person;
  let nusrat: Person;
  let rahim: Person;

  beforeAll(async () => {
    t = await createTestApp();
    presence = t.get(PresenceService);
    ownership = t.get(OwnershipService);
    manager = await createEmployee(t, 'manager');
    nusrat = await createEmployee(t, 'salesperson', { name: 'Nusrat Jahan' });
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
  });
  afterAll(() => t.close());

  const followUpsOf = (enquiryId: string) =>
    t.db
      .select({ ownerId: followUps.ownerId, dueOn: followUps.dueOn, status: followUps.status })
      .from(followUps)
      .where(eq(followUps.enquiryId, enquiryId))
      .orderBy(asc(followUps.id));

  describe('who is at work', () => {
    it('counts only approved leave that covers the day', async () => {
      const person = await createEmployee(t, 'salesperson');
      await createLeave(t, person, '2026-12-27', '2026-12-28');
      await createLeave(t, person, '2026-12-22', '2026-12-22', 'pending');
      const onLeave = (day: string) => t.tx((tx) => presence.isOnLeave(tx, person.id, day));
      expect([
        await onLeave('2026-12-22'),
        await onLeave('2026-12-26'),
        await onLeave('2026-12-27'),
        await onLeave('2026-12-28'),
        await onLeave('2026-12-29'),
      ]).toEqual([false, false, true, true, false]);
    });

    it('offers active salespeople who are checked in now, with their open orders', async () => {
      await checkIn(t, rahim, '09:12');
      await createEnquiry(t, { owner: rahim, createdBy: rahim });
      await createEnquiry(t, { owner: rahim, createdBy: rahim, stage: 'won' });
      await checkIn(t, manager);
      const gone = await createEmployee(t, 'salesperson');
      await checkIn(t, gone, '09:00', '10:30');
      const away = await createEmployee(t, 'salesperson');
      await checkIn(t, away);
      await createLeave(t, away, '2026-12-22', '2026-12-22');
      const former = await createEmployee(t, 'salesperson', { active: false });
      await checkIn(t, former);

      const candidates = await t.tx((tx) => presence.candidates(tx));
      expect(candidates).toEqual([
        { id: rahim.id, trainedForSchools: true, checkedInAt: new Date('2026-12-22T03:12:00Z'), openCount: 1 },
      ]);
      expect(await t.tx((tx) => presence.candidates(tx, { except: rahim.id }))).toEqual([]);
      await t.tx((tx) => presence.lockSalespeople(tx));
      await t.tx((tx) => presence.lockSalespeople(tx, [manager.id]));
    });
  });

  describe('who owns an order', () => {
    it('moves an order with a new follow-up, a notice and a history row', async () => {
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat, title: 'Textbooks' });
      const before = await ownership.openCount(t.db, rahim.id);
      const move = { enquiryId: order.id, toId: rahim.id, actorId: manager.id };
      const moved = await t.tx((tx) =>
        ownership.assign(tx, { ...move, reason: 'leave_approved', followUp: 'next_working_day' }),
      );
      expect(moved).toMatchObject({ enquiry_id: order.id, title: 'Textbooks', to_name: 'Rahim Mia' });
      expect(await followUpsOf(order.id)).toEqual([
        { ownerId: nusrat.id, dueOn: '2026-12-22', status: 'moved' },
        { ownerId: rahim.id, dueOn: '2026-12-23', status: 'pending' },
      ]);
      expect(await ownership.openCount(t.db, rahim.id)).toBe(before + 1);
      const [notice] = await t.db.select().from(notifications).where(eq(notifications.recipientId, rahim.id));
      expect(notice).toMatchObject({
        kind: 'order_moved',
        payload: { enquiry_id: order.id, title: 'Textbooks', reason: 'leave_approved' },
      });
      const history = await t.db.select().from(enquiryOwnerHistory).where(eq(enquiryOwnerHistory.enquiryId, order.id));
      expect(history).toEqual([
        expect.objectContaining({
          fromOwnerId: nusrat.id,
          toOwnerId: rahim.id,
          reason: 'leave_approved',
          actorId: manager.id,
        }),
      ]);
      const [event] = await t.db.select().from(auditEvents).where(eq(auditEvents.entityId, order.id));
      expect(event).toMatchObject({ action: 'owner_changed', before: { owner_id: nusrat.id } });
    });

    it('keeps the follow-up date for a move by hand, and changes nothing for the same owner', async () => {
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat, dueOn: '2026-12-30' });
      const byHand = { enquiryId: order.id, toId: rahim.id, actorId: manager.id, reason: 'manual' } as const;
      for (let n = 0; n < 2; n += 1) await t.tx((tx) => ownership.assign(tx, { ...byHand, followUp: 'keep_date' }));
      expect(await followUpsOf(order.id)).toEqual([{ ownerId: rahim.id, dueOn: '2026-12-30', status: 'pending' }]);
      const rows = await t.db.$count(enquiryOwnerHistory, eq(enquiryOwnerHistory.enquiryId, order.id));
      expect(rows).toBe(1);
    });

    it('leaves an order waiting with its follow-up, and gives it an owner again', async () => {
      const order = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      const change = { enquiryId: order.id, actorId: manager.id };
      const wait = () => t.tx((tx) => ownership.setWaiting(tx, { ...change, reason: 'owner_on_leave' }));
      expect(await wait()).toMatchObject({ enquiry_id: order.id });
      await wait();
      const [row] = await t.db.select().from(enquiries).where(eq(enquiries.id, order.id));
      expect([row.ownerId, row.waiting]).toEqual([null, true]);
      expect(await followUpsOf(order.id)).toEqual([{ ownerId: null, dueOn: '2026-12-22', status: 'pending' }]);
      await t.tx((tx) =>
        ownership.assign(tx, { ...change, toId: rahim.id, reason: 'check_in', followUp: 'next_working_day' }),
      );
      const rows = await t.db.$count(enquiryOwnerHistory, eq(enquiryOwnerHistory.enquiryId, order.id));
      expect(rows).toBe(2);
    });

    it('refuses a closed order, an unknown order and an unknown colleague', async () => {
      const won = await createEnquiry(t, { owner: nusrat, createdBy: nusrat, stage: 'won' });
      const open = await createEnquiry(t, { owner: nusrat, createdBy: nusrat });
      const assign = (enquiryId: string, toId: string) =>
        t.tx((tx) =>
          ownership.assign(tx, { enquiryId, toId, actorId: manager.id, reason: 'manual', followUp: 'keep_date' }),
        );
      await expect(assign(won.id, rahim.id)).rejects.toMatchObject({ status: 409, code: 'ENQUIRY_CLOSED' });
      await expect(assign(uuidv7(), rahim.id)).rejects.toMatchObject({ status: 404 });
      await expect(assign(open.id, uuidv7())).rejects.toMatchObject({ status: 404 });
    });
  });

  it('answers with nothing to move until the reassignment and the roster are built', async () => {
    const leave = await createLeave(t, nusrat, '2026-12-27', '2026-12-27');
    const arrival = await checkIn(t, nusrat);
    const service = t.get(ReassignmentService);
    const nothing = { moved: [], waiting: [] };
    expect(await t.tx((tx) => service.onLeaveApproved(tx, leave))).toEqual(nothing);
    expect(await t.tx((tx) => service.onCheckIn(tx, arrival))).toEqual(nothing);
    expect(await t.tx((tx) => t.get(StallService).pickOwner(tx, 'school'))).toBeNull();
  });
});
