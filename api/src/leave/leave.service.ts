import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, sql } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { Clock } from '../common/clock';
import { Ctx, seesEveryone } from '../common/context';
import { AppError, conflict, invalid, notFound, onViolation, unauthenticated } from '../common/errors';
import { orderBy, Page, pageWindow, toPage } from '../common/paging';
import { countWorkingDays } from '../common/working-days';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { employees, leaveRequests } from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import { PresenceService } from '../reassignment/presence.service';
import { MoveResult, ReassignmentService } from '../reassignment/reassignment.service';
import { RosterEntryJson, rosterEntryJson, RosterService } from '../roster/roster.service';
import { CreateLeaveDto, DecideLeaveDto, LeaveQuery } from './leave.dto';
import {
  approvalProblem,
  approvedDays,
  cancelProblem,
  daysTaken,
  firstApproverRole,
  checkRequest,
  LeaveDates,
  LeaveUse,
  mayDecide,
  pendingDays,
  remainingDays,
  yearOf,
} from './leave.rules';

type LeaveRow = typeof leaveRequests.$inferSelect;
type EmployeeRow = typeof employees.$inferSelect;

type StatusChange = Partial<LeaveRow> & Pick<LeaveRow, 'status'>;

interface LockedRequest {
  leave: LeaveRow;
  employee: EmployeeRow;
}

const SORTABLE = { created_at: leaveRequests.createdAt, start_on: leaveRequests.startOn };

/** What the API answers. The name saves the approver's screen a second request. */
export function leaveJson(row: LeaveRow, employeeName: string) {
  return {
    id: row.id,
    employee: { id: row.employeeId, name: employeeName },
    start_on: row.startOn,
    end_on: row.endOn,
    days: row.days,
    days_taken: row.daysTaken,
    reason: row.reason,
    status: row.status,
    decided_by: row.decidedBy,
    decided_at: row.decidedAt,
    note: row.note,
    created_at: row.createdAt,
  };
}

export type LeaveJson = ReturnType<typeof leaveJson>;

/** What an approval changed, for the approver's screen. */
export interface ApprovalJson extends MoveResult {
  leave: LeaveJson;
  removed_shifts: RosterEntryJson[];
}

export interface BalanceJson {
  employee_id: string;
  year: number;
  entitled: number;
  approved_days: number;
  pending_days: number;
  remaining: number;
}

/** What goes in the history: no reason and no note, because they are personal. */
const auditValues = (row: LeaveRow) => ({
  status: row.status,
  start_on: row.startOn,
  end_on: row.endOn,
  days: row.days,
  ...(row.daysTaken === null ? {} : { days_taken: row.daysTaken }),
});

/** What a notice says about leave: whose it is, and when. */
const aboutLeave = (employee: EmployeeRow, leave: LeaveRow) => ({
  leave_id: leave.id,
  employee_id: employee.id,
  employee_name: employee.name,
  start_on: leave.startOn,
  end_on: leave.endOn,
});

const overlap = onViolation('ex_leave_requests_overlap', conflict('LEAVE_OVERLAP'));

@Injectable()
export class LeaveService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly audit: AuditService,
    private readonly notices: NotificationsService,
    private readonly presence: PresenceService,
    private readonly reassignment: ReassignmentService,
    private readonly roster: RosterService,
  ) {}

  async list(ctx: Ctx, query: LeaveQuery): Promise<Page<LeaveJson>> {
    const where = and(
      this.visibleTo(ctx),
      query.status ? eq(leaveRequests.status, query.status) : undefined,
      query.employee_id ? eq(leaveRequests.employeeId, query.employee_id) : undefined,
    );
    const { limit, offset } = pageWindow(query);
    const rows = await this.withNames()
      .where(where)
      .orderBy(orderBy(query.sort, SORTABLE, '-created_at'), leaveRequests.id)
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(leaveRequests).where(where);
    return toPage(
      rows.map(({ leave, name }) => leaveJson(leave, name)),
      total,
      query,
    );
  }

  async get(ctx: Ctx, id: string): Promise<LeaveJson> {
    const [row] = await this.withNames().where(and(eq(leaveRequests.id, id), this.visibleTo(ctx)));
    if (!row) throw notFound();
    return leaveJson(row.leave, row.name);
  }

  async balance(ctx: Ctx, employeeId: string, year = yearOf(this.clock.today())): Promise<BalanceJson> {
    if (!seesEveryone(ctx) && employeeId !== ctx.employeeId) throw notFound();
    const [employee] = await this.db.select().from(employees).where(eq(employees.id, employeeId));
    if (!employee) throw notFound();
    const entitled = employee.yearlyLeaveDays;
    const requests = await this.requestsOfYear(this.db, employeeId, year);
    return {
      employee_id: employeeId,
      year,
      entitled,
      approved_days: approvedDays(requests),
      pending_days: pendingDays(requests),
      remaining: remainingDays(entitled, requests),
    };
  }

  /** Saves a pending request and tells the approver. The person's row is locked, so two requests cannot share days. */
  async request(ctx: Ctx, dto: CreateLeaveDto): Promise<LeaveJson> {
    const dates = { startOn: dto.start_on, endOn: dto.end_on };
    return inTransaction(this.db, async (tx) => {
      const [employee] = await tx.select().from(employees).where(eq(employees.id, ctx.employeeId)).for('update');
      if (!employee.active) throw unauthenticated();
      await this.checkDates(tx, employee, dates);
      const [row] = await tx
        .insert(leaveRequests)
        .values({
          ...dates,
          employeeId: employee.id,
          days: countWorkingDays(dates.startOn, dates.endOn),
          reason: dto.reason,
          createdAt: this.clock.now(),
        })
        .returning()
        .catch(overlap);
      await this.tellApprover(tx, employee, row);
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'leave_request',
        entityId: row.id,
        action: 'created',
        after: auditValues(row),
      });
      return leaveJson(row, employee.name);
    });
  }

  /** Approves, removes the shifts on those days and moves the open orders: all of it, or nothing. */
  async approve(ctx: Ctx, id: string, dto: DecideLeaveDto): Promise<ApprovalJson> {
    return inTransaction(this.db, async (tx) => {
      await this.presence.lockSalespeople(tx, [await this.requesterOf(tx, id)]);
      const { leave: request, employee } = await this.lockUndecided(tx, ctx, id);
      const requests = await this.requestsOfYear(tx, employee.id, yearOf(request.startOn));
      const problem = approvalProblem(request, this.clock.today(), employee.yearlyLeaveDays - approvedDays(requests));
      if (problem) throw new AppError(problem === 'LEAVE_ENDED' ? 409 : 422, problem);
      const leave = await this.decide(tx, ctx, { leave: request, employee }, 'approved', dto);
      const shifts = await this.roster.removeForLeave(tx, leave, ctx.employeeId);
      const orders: MoveResult =
        employee.role === 'salesperson'
          ? await this.reassignment.onLeaveApproved(tx, leave)
          : { moved: [], waiting: [] };
      return {
        leave: leaveJson(leave, employee.name),
        ...orders,
        removed_shifts: shifts.map((shift) => rosterEntryJson(shift, employee.name)),
      };
    });
  }

  async refuse(ctx: Ctx, id: string, dto: DecideLeaveDto): Promise<LeaveJson> {
    return inTransaction(this.db, async (tx) => {
      await this.lockRequester(tx, id);
      const request = await this.lockUndecided(tx, ctx, id);
      return leaveJson(await this.decide(tx, ctx, request, 'refused', dto), request.employee.name);
    });
  }

  /** Cancels, and gives back the days not taken. Removed shifts and moved orders stay as they are. */
  async cancel(ctx: Ctx, id: string): Promise<LeaveJson> {
    return inTransaction(this.db, async (tx) => {
      await this.lockRequester(tx, id);
      const { leave: before, employee } = await this.lockRequest(tx, id);
      const isOwn = employee.id === ctx.employeeId;
      if (!isOwn && !mayDecide(ctx.role, employee.role)) throw notFound();
      const today = this.clock.today();
      const problem = cancelProblem(before, today);
      if (problem) throw conflict(problem);
      const leave = await this.change(tx, ctx, before, { status: 'cancelled', daysTaken: daysTaken(before, today) });
      // Who else needs to know: whoever approved it or, while nobody had, whoever was asked to.
      const approvers = before.decidedBy ? [before.decidedBy] : await this.approversOf(tx, employee);
      for (const recipientId of isOwn ? approvers : [employee.id])
        await this.tellOutcome(tx, recipientId, employee, leave);
      return leaveJson(leave, employee.name);
    });
  }

  /** Cancels what is still pending for someone who leaves the shop. The caller has locked the person. */
  async cancelPending(tx: Tx, ctx: Ctx, employeeId: string): Promise<void> {
    const pending = await tx
      .select()
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, employeeId), eq(leaveRequests.status, 'pending')))
      .orderBy(leaveRequests.id)
      .for('update');
    for (const request of pending) await this.change(tx, ctx, request, { status: 'cancelled', daysTaken: 0 });
  }

  /** Read before any lock, because people are locked before leave requests (rule AD-4). It never changes. */
  private async requesterOf(tx: Tx, leaveId: string): Promise<string> {
    const [request] = await tx
      .select({ employeeId: leaveRequests.employeeId })
      .from(leaveRequests)
      .where(eq(leaveRequests.id, leaveId));
    if (!request) throw notFound();
    return request.employeeId;
  }

  /** Locks the person who asked. Comes before the lock on their request, or two decisions at once deadlock. */
  private async lockRequester(tx: Tx, leaveId: string): Promise<void> {
    const requesterId = await this.requesterOf(tx, leaveId);
    await tx.select({ id: employees.id }).from(employees).where(eq(employees.id, requesterId)).for('update');
  }

  private async lockRequest(tx: Tx, id: string): Promise<LockedRequest> {
    const [row] = await tx
      .select({ leave: leaveRequests, employee: employees })
      .from(leaveRequests)
      .innerJoin(employees, eq(employees.id, leaveRequests.employeeId))
      .where(eq(leaveRequests.id, id))
      .for('update', { of: leaveRequests });
    if (!row) throw notFound();
    return row;
  }

  /** Locks a pending request that the caller may decide. */
  private async lockUndecided(tx: Tx, ctx: Ctx, id: string): Promise<LockedRequest> {
    const row = await this.lockRequest(tx, id);
    if (row.employee.id === ctx.employeeId) throw new AppError(403, 'SELF_APPROVAL');
    if (!mayDecide(ctx.role, row.employee.role)) throw notFound();
    if (row.leave.status !== 'pending') throw conflict('LEAVE_DECIDED');
    return row;
  }

  /** Saves the decision and tells the person who asked. */
  private async decide(
    tx: Tx,
    ctx: Ctx,
    { leave: request, employee }: { leave: LeaveRow; employee: EmployeeRow },
    status: 'approved' | 'refused',
    { note }: DecideLeaveDto,
  ): Promise<LeaveRow> {
    const decision = { status, note: note || null, decidedBy: ctx.employeeId, decidedAt: this.clock.now() };
    const leave = await this.change(tx, ctx, request, decision);
    await this.tellOutcome(tx, employee.id, employee, leave);
    return leave;
  }

  /** Saves a new status and adds it to the history. */
  private async change(tx: Tx, ctx: Ctx, before: LeaveRow, values: StatusChange): Promise<LeaveRow> {
    const [leave] = await tx.update(leaveRequests).set(values).where(eq(leaveRequests.id, before.id)).returning();
    await this.audit.record(tx, {
      actorId: ctx.employeeId,
      entity: 'leave_request',
      entityId: leave.id,
      action: leave.status,
      before: auditValues(before),
      after: auditValues(leave),
    });
    return leave;
  }

  private tellOutcome(tx: Tx, recipientId: string, employee: EmployeeRow, leave: LeaveRow): Promise<void> {
    const payload = { ...aboutLeave(employee, leave), status: leave.status };
    return this.notices.notify(tx, { recipientId, kind: 'leave_decided', payload });
  }

  /** Who approves this person's leave day to day: the owner for the manager, the manager for everyone else. */
  private async approversOf(tx: Tx, employee: EmployeeRow): Promise<string[]> {
    const approvers = await tx
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.role, firstApproverRole(employee.role)), eq(employees.active, true)));
    return approvers.map(({ id }) => id);
  }

  private async checkDates(tx: Tx, employee: EmployeeRow, dates: LeaveDates): Promise<void> {
    const requests = await this.requestsOfYear(tx, employee.id, yearOf(dates.startOn));
    const check = checkRequest(dates, this.clock.today(), remainingDays(employee.yearlyLeaveDays, requests));
    if (check.ok) return;
    if (check.code === 'LEAVE_EXCEEDS_BALANCE') throw new AppError(422, check.code, check.field);
    throw invalid({ field: check.field, code: check.code });
  }

  private async tellApprover(tx: Tx, employee: EmployeeRow, leave: LeaveRow): Promise<void> {
    for (const recipientId of await this.approversOf(tx, employee)) {
      await this.notices.notify(tx, {
        recipientId,
        kind: 'leave_requested',
        payload: { ...aboutLeave(employee, leave), days: leave.days },
      });
    }
  }

  /** Leave never crosses a year, so the first day says which balance it uses. */
  private requestsOfYear(db: Db | Tx, employeeId: string, year: number): Promise<LeaveUse[]> {
    return db
      .select({ status: leaveRequests.status, days: leaveRequests.days, daysTaken: leaveRequests.daysTaken })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, employeeId), sql`extract(year from ${leaveRequests.startOn}) = ${year}`));
  }

  private withNames() {
    return this.db
      .select({ leave: leaveRequests, name: employees.name })
      .from(leaveRequests)
      .innerJoin(employees, eq(employees.id, leaveRequests.employeeId));
  }

  private visibleTo(ctx: Ctx) {
    return seesEveryone(ctx) ? undefined : eq(leaveRequests.employeeId, ctx.employeeId);
  }
}
