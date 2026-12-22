import { Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, isNull, lte, ne, notExists, or, sql } from 'drizzle-orm';
import { Clock, Day } from '../common/clock';
import { Tx } from '../database/database';
import { attendance, employees, enquiries, leaveRequests, OPEN_STAGES } from '../database/schema';
import { Candidate } from './colleague.rules';

/** Who is at work, read inside the caller's transaction. */
@Injectable()
export class PresenceService {
  constructor(private readonly clock: Clock) {}

  /** True when approved leave covers the day. Pending, refused and cancelled leave do not count. */
  async isOnLeave(tx: Tx, employeeId: string, day: Day): Promise<boolean> {
    const rows = await tx
      .select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, employeeId), ...this.approvedOn(day)))
      .limit(1);
    return rows.length > 0;
  }

  /** The active manager who can take orders today, or null when there is none at hand. */
  async managerAtHand(tx: Tx, options: { except?: string } = {}): Promise<string | null> {
    const [manager] = await tx
      .select({ id: employees.id })
      .from(employees)
      .where(
        and(
          eq(employees.role, 'manager'),
          eq(employees.active, true),
          notExists(this.onLeaveToday(tx)),
          options.except ? ne(employees.id, options.except) : undefined,
        ),
      )
      .orderBy(asc(employees.id))
      .limit(1);
    return manager?.id ?? null;
  }

  /** Active salespeople checked in today, not checked out and not on approved leave, with their open orders. */
  async candidates(tx: Tx, options: { except?: string } = {}): Promise<Candidate[]> {
    const today = this.clock.today();
    return tx
      .select({
        id: employees.id,
        trainedForSchools: employees.trainedForSchools,
        checkedInAt: attendance.checkInAt,
        openCount: tx.$count(
          enquiries,
          and(eq(enquiries.ownerId, employees.id), inArray(enquiries.stage, OPEN_STAGES)),
        ),
      })
      .from(employees)
      .innerJoin(attendance, and(eq(attendance.employeeId, employees.id), eq(attendance.workDate, today)))
      .where(
        and(
          eq(employees.role, 'salesperson'),
          eq(employees.active, true),
          isNull(attendance.checkOutAt),
          notExists(this.onLeaveToday(tx)),
          options.except ? ne(employees.id, options.except) : undefined,
        ),
      )
      .orderBy(asc(employees.id));
  }

  /**
   * Locks every active salesperson, plus the people in `also`, always in id order.
   * Two requests that move orders then wait for each other instead of both filling the same person to the cap.
   */
  async lockSalespeople(tx: Tx, also: string[] = []): Promise<void> {
    const activeSalesperson = and(eq(employees.role, 'salesperson'), eq(employees.active, true));
    await tx
      .select({ id: employees.id })
      .from(employees)
      .where(also.length > 0 ? or(activeSalesperson, inArray(employees.id, also)) : activeSalesperson)
      .orderBy(asc(employees.id))
      .for('update');
  }

  /**
   * Locks one person and reads them as they are now. Leave approval and deactivation lock the same row, so an
   * order given to this person after the lock cannot miss either of them. Undefined when there is no such person.
   */
  async lockPerson(tx: Tx, employeeId: string) {
    const [person] = await tx.select().from(employees).where(eq(employees.id, employeeId)).for('update');
    return person;
  }

  /** For `exists` in a query on employees: the person has approved leave today. */
  onLeaveToday(tx: Tx) {
    return tx
      .select({ one: sql`1` })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, employees.id), ...this.approvedOn(this.clock.today())));
  }

  private approvedOn(day: Day) {
    return [eq(leaveRequests.status, 'approved'), lte(leaveRequests.startOn, day), gte(leaveRequests.endOn, day)];
  }
}
