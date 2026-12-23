import { eq, isNotNull, isNull } from 'drizzle-orm';
import { dhakaDay, FixedClock } from '../../src/common/clock';
import { openDatabase } from '../../src/database/database';
import {
  customers,
  employees,
  enquiries,
  leaveRequests,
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
    const [notice] = await db.select().from(notifications).where(isNull(notifications.readAt));
    expect(notice).toMatchObject({ kind: 'leave_requested', payload: { leave_id: leave.id } });
    const stall = await db.select().from(rosterEntries).where(eq(rosterEntries.place, 'book_fair_stall'));
    expect(stall.map((shift) => shift.workDate)).toEqual([now.slice(0, 10)]);
    const closed = await db.select({ at: enquiries.closedAt }).from(enquiries).where(isNotNull(enquiries.closedAt));
    const thisMonth = now.slice(0, 7);
    const earlier = closed.map(({ at }) => dhakaDay(at!).slice(0, 7)).filter((month) => month < thisMonth);
    expect(new Set(earlier).size).toBeGreaterThanOrEqual(5);
    expect(closed.every(({ at }) => at! < new Date(now))).toBe(true);
    await handle.close();
  });
});
