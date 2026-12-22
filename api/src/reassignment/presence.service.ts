import { Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, isNull, lte, ne, notExists, or, sql } from 'drizzle-orm';
import { Clock, Day } from '../common/clock';
import { Tx } from '../database/database';
import { attendance, employees, enquiries, leaveRequests, OPEN_STAGES } from '../database/schema';

/** A salesperson who is in the shop now and could take an order. */
export interface Candidate {
  id: string;
  trainedForSchools: boolean;
  checkedInAt: Date;
  openCount: number;
}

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

  /** Active salespeople checked in today, not checked out and not on approved leave, with their open orders. */
  async candidates(tx: Tx, options: { except?: string } = {}): Promise<Candidate[]> {
    const today = this.clock.today();
    const onLeave = tx
      .select({ one: sql`1` })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, employees.id), ...this.approvedOn(today)));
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
          notExists(onLeave),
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

  private approvedOn(day: Day) {
    return [eq(leaveRequests.status, 'approved'), lte(leaveRequests.startOn, day), gte(leaveRequests.endOn, day)];
  }
}
