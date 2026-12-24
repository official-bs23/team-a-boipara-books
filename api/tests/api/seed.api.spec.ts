import { and, between, eq, isNotNull, isNull } from 'drizzle-orm';
import { dhakaDay, FixedClock } from '../../src/common/clock';
import { openDatabase } from '../../src/database/database';
import {
  attendance,
  contacts,
  customers,
  employees,
  enquiries,
  LEAVE_STATUSES,
  leaveRequests,
  NOTICE_KINDS,
  notifications,
  rosterEntries,
} from '../../src/database/schema';
import { seed } from '../../src/database/seed';

describe('demo data', () => {
  it.each([
    ['a working day', '2026-12-24T10:00:00+06:00'],
    ['a Friday', '2026-12-25T10:00:00+06:00'],
    ['before the shop opens on the last day of the year', '2026-12-31T07:00:00+06:00'],
    ['the first day of the year', '2027-01-01T10:00:00+06:00'],
  ])('is ready for both stories on %s', async (_name, now) => {
    const handle = openDatabase('pglite');
    await handle.migrate();
    const { db } = handle;
    expect(await seed(db, 'demo-password-1', new FixedClock(now))).toBe(true);
    expect(await seed(db, 'demo-password-1', new FixedClock(now))).toBe(false);

    const [order] = await db
      .select({ owner: employees.name, type: customers.type, stage: enquiries.stage })
      .from(enquiries)
      .innerJoin(employees, eq(employees.id, enquiries.ownerId))
      .innerJoin(customers, eq(customers.id, enquiries.customerId))
      .where(eq(enquiries.title, '300 class-six textbooks'));
    expect(order).toEqual({ owner: 'Nusrat Jahan', type: 'school', stage: 'quotation' });
    const [leave] = await db.select().from(leaveRequests).where(eq(leaveRequests.status, 'pending'));
    expect(leave.startOn.slice(0, 4)).toBe(leave.endOn.slice(0, 4));
    expect(leave.startOn >= now.slice(0, 10)).toBe(true);
    const [notice] = await db
      .select()
      .from(notifications)
      .where(and(isNull(notifications.readAt), eq(notifications.kind, 'leave_requested')));
    expect(notice).toMatchObject({ payload: { leave_id: leave.id } });
    const stall = await db.select().from(rosterEntries).where(eq(rosterEntries.place, 'book_fair_stall'));
    expect(stall.map((shift) => shift.workDate)).toEqual([now.slice(0, 10)]);
    const onLeave = await db
      .select()
      .from(rosterEntries)
      .innerJoin(
        leaveRequests,
        and(
          eq(leaveRequests.employeeId, rosterEntries.employeeId),
          eq(leaveRequests.status, 'approved'),
          between(rosterEntries.workDate, leaveRequests.startOn, leaveRequests.endOn),
        ),
      );
    expect(onLeave).toEqual([]);
    const closed = await db.select({ at: enquiries.closedAt }).from(enquiries).where(isNotNull(enquiries.closedAt));
    const thisMonth = now.slice(0, 7);
    const earlier = closed.map(({ at }) => dhakaDay(at!).slice(0, 7)).filter((month) => month < thisMonth);
    expect(new Set(earlier).size).toBeGreaterThanOrEqual(5);
    expect(closed.every(({ at }) => at! < new Date(now))).toBe(true);
    await handle.close();
  });

  it('gives everyone something to see on their pages', async () => {
    const now = new Date('2026-12-24T15:00:00+06:00');
    const handle = openDatabase('pglite');
    await handle.migrate();
    const { db } = handle;
    await seed(db, 'demo-password-1', new FixedClock(now.toISOString()));

    const people = await db.select().from(employees).where(eq(employees.active, true));
    for (const { id, name, role } of people) {
      const unread = and(eq(notifications.recipientId, id), isNull(notifications.readAt));
      expect([name, 'unread', await db.$count(notifications, unread)]).not.toContain(0);
      expect([name, 'attendance', await db.$count(attendance, eq(attendance.employeeId, id))]).not.toContain(0);
      if (role === 'owner') continue;
      expect([name, 'leave', await db.$count(leaveRequests, eq(leaveRequests.employeeId, id))]).not.toContain(0);
      expect([name, 'shifts', await db.$count(rosterEntries, eq(rosterEntries.employeeId, id))]).not.toContain(0);
    }
    for (const { id, name } of await db.select().from(customers)) {
      expect([name, 'contacts', await db.$count(contacts, eq(contacts.customerId, id))]).not.toContain(0);
    }
    expect(await db.$count(employees, eq(employees.active, false))).toBe(1);
    expect(new Set((await db.select().from(leaveRequests)).map(({ status }) => status))).toEqual(
      new Set(LEAVE_STATUSES),
    );
    expect(new Set((await db.select().from(notifications)).map(({ kind }) => kind))).toEqual(new Set(NOTICE_KINDS));

    const waiting = await db.select().from(enquiries).where(isNull(enquiries.ownerId));
    expect(waiting.map(({ title }) => title)).toEqual(['Comics and colouring books']);
    const shift = await db.select().from(rosterEntries).where(eq(rosterEntries.place, 'book_fair_stall'));
    expect(waiting[0].createdAt < shift[0].startsAt).toBe(true);
    await handle.close();
  });
});
