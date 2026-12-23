import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, ilike, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/passwords';
import { Clock } from '../common/clock';
import { Ctx } from '../common/context';
import { conflict, invalid, notFound, onViolation } from '../common/errors';
import { orderBy, Page, pageWindow, searchPattern, toPage } from '../common/paging';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { employees, refreshTokens } from '../database/schema';
import { LeaveService } from '../leave/leave.service';
import { OwnershipService } from '../reassignment/ownership.service';
import { RosterService } from '../roster/roster.service';
import { CreateEmployeeDto, EmployeeQuery, UpdateEmployeeDto } from './employees.dto';

type EmployeeRow = typeof employees.$inferSelect;

const SORTABLE = { name: employees.name, role: employees.role, created_at: employees.createdAt };

/** What the API answers. The password hash never leaves the service. */
export function employeeJson(row: EmployeeRow) {
  return {
    id: row.id,
    name: row.name,
    department: row.department,
    role: row.role,
    email: row.email,
    trained_for_schools: row.trainedForSchools,
    yearly_leave_days: row.yearlyLeaveDays,
    active: row.active,
    created_at: row.createdAt,
  };
}

export type EmployeeJson = ReturnType<typeof employeeJson>;

/** What goes in the history: no name, no email. */
const auditValues = (row: EmployeeRow) => ({
  role: row.role,
  trained_for_schools: row.trainedForSchools,
  yearly_leave_days: row.yearlyLeaveDays,
  active: row.active,
});

const emailTaken = onViolation('uq_employees_email', conflict('EMAIL_TAKEN'));

/** The module to copy: list, create, update and one action, each with its checks, history and transaction. */
@Injectable()
export class EmployeesService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly audit: AuditService,
    private readonly passwords: PasswordService,
    private readonly ownership: OwnershipService,
    private readonly leave: LeaveService,
    private readonly roster: RosterService,
  ) {}

  async list(query: EmployeeQuery): Promise<Page<EmployeeJson>> {
    const where = and(
      query.role ? eq(employees.role, query.role) : undefined,
      query.active === undefined ? undefined : eq(employees.active, query.active),
      query.q ? ilike(employees.name, searchPattern(query.q)) : undefined,
    );
    const { limit, offset } = pageWindow(query);
    const rows = await this.db
      .select()
      .from(employees)
      .where(where)
      .orderBy(orderBy(query.sort, SORTABLE, 'name'), employees.id)
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(employees).where(where);
    return toPage(rows.map(employeeJson), total, query);
  }

  async create(ctx: Ctx, dto: CreateEmployeeDto): Promise<EmployeeJson> {
    this.checkTraining(dto.role, dto.trained_for_schools);
    const passwordHash = await this.passwords.hash(dto.password);
    return inTransaction(this.db, async (tx) => {
      const [row] = await tx
        .insert(employees)
        .values({
          name: dto.name,
          department: dto.department,
          role: dto.role,
          email: dto.email,
          passwordHash,
          trainedForSchools: dto.trained_for_schools,
          yearlyLeaveDays: dto.yearly_leave_days,
          createdAt: this.clock.now(),
        })
        .returning()
        .catch(emailTaken);
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'employee',
        entityId: row.id,
        action: 'created',
        after: auditValues(row),
      });
      return employeeJson(row);
    });
  }

  async update(ctx: Ctx, id: string, dto: UpdateEmployeeDto): Promise<EmployeeJson> {
    return inTransaction(this.db, async (tx) => {
      const before = await this.lock(tx, id);
      const role = dto.role ?? before.role;
      if (role !== before.role) await this.checkCanLeaveRole(tx, ctx, before);
      this.checkTraining(role, dto.trained_for_schools);
      const [row] = await tx
        .update(employees)
        .set({
          name: dto.name,
          department: dto.department,
          role,
          email: dto.email,
          trainedForSchools: role === 'salesperson' ? dto.trained_for_schools : false,
          yearlyLeaveDays: dto.yearly_leave_days,
        })
        .where(eq(employees.id, id))
        .returning()
        .catch(emailTaken);
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'employee',
        entityId: id,
        action: 'updated',
        before: auditValues(before),
        after: auditValues(row),
      });
      return employeeJson(row);
    });
  }

  /** The person can no longer sign in, and leaves the roster and the approval list. What they did stays in the records. */
  async deactivate(ctx: Ctx, id: string): Promise<EmployeeJson> {
    return inTransaction(this.db, async (tx) => {
      const before = await this.lock(tx, id);
      if (!before.active) return employeeJson(before);
      await this.checkCanLeaveRole(tx, ctx, before);
      const [row] = await tx.update(employees).set({ active: false }).where(eq(employees.id, id)).returning();
      await tx
        .update(refreshTokens)
        .set({ revokedAt: this.clock.now() })
        .where(and(eq(refreshTokens.employeeId, id), isNull(refreshTokens.revokedAt)));
      await this.roster.removeComing(tx, id, ctx.employeeId);
      await this.leave.cancelPending(tx, ctx, id);
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'employee',
        entityId: id,
        action: 'deactivated',
        before: auditValues(before),
        after: auditValues(row),
      });
      return employeeJson(row);
    });
  }

  private async lock(tx: Tx, id: string): Promise<EmployeeRow> {
    const [row] = await tx.select().from(employees).where(eq(employees.id, id)).for('update');
    if (!row) throw notFound();
    return row;
  }

  private checkTraining(role: string, trained?: boolean): void {
    if (trained && role !== 'salesperson') {
      throw invalid({ field: 'trained_for_schools', code: 'ONLY_FOR_SALESPEOPLE' });
    }
  }

  /** Nobody locks themselves out, and no open enquiry stays with someone who cannot work on it. */
  private async checkCanLeaveRole(tx: Tx, ctx: Ctx, employee: EmployeeRow): Promise<void> {
    if (employee.id === ctx.employeeId) throw conflict('OWN_ACCOUNT');
    if ((await this.ownership.openCount(tx, employee.id)) > 0) throw conflict('HAS_OPEN_ENQUIRIES');
  }
}
