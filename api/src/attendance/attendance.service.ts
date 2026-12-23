import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { Clock, dhakaDay } from '../common/clock';
import { Ctx } from '../common/context';
import { conflict, onViolation } from '../common/errors';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { attendance, employees } from '../database/schema';
import { MovedOrder } from '../reassignment/ownership.service';
import { PresenceService } from '../reassignment/presence.service';
import { ReassignmentService } from '../reassignment/reassignment.service';

type AttendanceRow = typeof attendance.$inferSelect;

export function attendanceJson(row: AttendanceRow, employeeName: string) {
  return {
    id: row.id,
    employee: { id: row.employeeId, name: employeeName },
    date: row.workDate,
    check_in_at: row.checkInAt,
    check_out_at: row.checkOutAt,
  };
}

export type AttendanceJson = ReturnType<typeof attendanceJson>;

/** A check-in, and what it did to the orders that were waiting for someone. */
export interface CheckInJson {
  attendance: AttendanceJson;
  moved: MovedOrder[];
  waiting_count: number;
}

const secondCheckIn = onViolation('uq_attendance_employee_id_work_date', conflict('ALREADY_CHECKED_IN'));

@Injectable()
export class AttendanceService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly presence: PresenceService,
    private readonly reassignment: ReassignmentService,
  ) {}

  /** Any day of the week, with or without a shift. Waiting orders move in the same transaction. */
  async checkIn(ctx: Ctx): Promise<CheckInJson> {
    return inTransaction(this.db, async (tx) => {
      await this.presence.lockSalespeople(tx, [ctx.employeeId]);
      const now = this.clock.now();
      const workDate = dhakaDay(now);
      if (await this.presence.isOnLeave(tx, ctx.employeeId, workDate)) throw conflict('ON_LEAVE');
      const [row] = await tx
        .insert(attendance)
        .values({ employeeId: ctx.employeeId, workDate, checkInAt: now })
        .returning()
        .catch(secondCheckIn);
      const { moved, waiting } = await this.reassignment.onCheckIn(tx, row);
      return {
        attendance: attendanceJson(row, await this.nameOf(tx, ctx.employeeId)),
        moved,
        waiting_count: waiting.length,
      };
    });
  }

  private async nameOf(tx: Tx, employeeId: string): Promise<string> {
    const [{ name }] = await tx.select({ name: employees.name }).from(employees).where(eq(employees.id, employeeId));
    return name;
  }
}
