import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, isNull, lt, SQL } from 'drizzle-orm';
import { Clock, dhakaDay } from '../common/clock';
import { Ctx, seesEveryone } from '../common/context';
import { conflict, invalid, onViolation } from '../common/errors';
import { orderBy, Page, PageQuery, pageWindow, toPage } from '../common/paging';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { attendance, employees } from '../database/schema';
import { MovedOrder } from '../reassignment/ownership.service';
import { PresenceService } from '../reassignment/presence.service';
import { ReassignmentService } from '../reassignment/reassignment.service';
import { AttendanceQuery } from './attendance.dto';

type AttendanceRow = typeof attendance.$inferSelect;

const SORTABLE = { check_in_at: attendance.checkInAt };
/** Earlier than any record, and safely inside what the database can hold. */
const FIRST_DAY = '2000-01-01';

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

  async checkOut(ctx: Ctx): Promise<AttendanceJson> {
    return inTransaction(this.db, async (tx) => {
      const now = this.clock.now();
      const today = and(eq(attendance.employeeId, ctx.employeeId), eq(attendance.workDate, dhakaDay(now)));
      const [row] = await tx
        .update(attendance)
        .set({ checkOutAt: now })
        .where(and(today, isNull(attendance.checkOutAt)))
        .returning();
      if (!row) throw conflict((await tx.$count(attendance, today)) > 0 ? 'ALREADY_CHECKED_OUT' : 'NOT_CHECKED_IN');
      return attendanceJson(row, await this.nameOf(tx, ctx.employeeId));
    });
  }

  /** One day, in the order people arrived. */
  async list(ctx: Ctx, query: AttendanceQuery): Promise<Page<AttendanceJson>> {
    const date = query.date ?? this.clock.today();
    if (date < FIRST_DAY) throw invalid({ field: 'date', code: 'OUT_OF_RANGE' });
    const own = seesEveryone(ctx) ? undefined : eq(attendance.employeeId, ctx.employeeId);
    return this.page(query, 'check_in_at', and(eq(attendance.workDate, date), own));
  }

  /** Days before today that nobody closed, newest first. Today is still open. */
  async missingCheckOuts(query: PageQuery): Promise<Page<AttendanceJson>> {
    return this.page(
      query,
      '-check_in_at',
      and(lt(attendance.workDate, this.clock.today()), isNull(attendance.checkOutAt)),
    );
  }

  private async page(query: PageQuery, sort: string, where: SQL | undefined): Promise<Page<AttendanceJson>> {
    const { limit, offset } = pageWindow(query);
    const rows = await this.db
      .select({ row: attendance, name: employees.name })
      .from(attendance)
      .innerJoin(employees, eq(employees.id, attendance.employeeId))
      .where(where)
      .orderBy(orderBy(query.sort, SORTABLE, sort), attendance.id)
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(attendance).where(where);
    return toPage(
      rows.map(({ row, name }) => attendanceJson(row, name)),
      total,
      query,
    );
  }

  private async nameOf(tx: Tx, employeeId: string): Promise<string> {
    const [{ name }] = await tx.select({ name: employees.name }).from(employees).where(eq(employees.id, employeeId));
    return name;
  }
}
