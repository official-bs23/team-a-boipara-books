import { Inject, Injectable } from '@nestjs/common';
import { and, asc, between, eq, gte, SQL } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { addDays, Clock, Day, dhakaInstant, dhakaIso } from '../common/clock';
import { Ctx, seesEveryone } from '../common/context';
import { conflict, invalid, notFound, onViolation } from '../common/errors';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { employees, rosterEntries } from '../database/schema';
import { PresenceService } from '../reassignment/presence.service';
import { CreateRosterEntryDto } from './roster.dto';
import { shiftProblems, weekProblem } from './roster.rules';

export type RosterRow = typeof rosterEntries.$inferSelect;

const dhakaTime = (instant: Date): string => dhakaIso(instant).slice(11, 16);

/** What the API answers. Times are wall-clock times in Dhaka, as they were typed. */
export function rosterEntryJson(row: RosterRow, employeeName: string) {
  return {
    id: row.id,
    employee: { id: row.employeeId, name: employeeName },
    date: row.workDate,
    start_time: dhakaTime(row.startsAt),
    end_time: dhakaTime(row.endsAt),
    place: row.place,
  };
}

export type RosterEntryJson = ReturnType<typeof rosterEntryJson>;

/** Whose leave it is and which days it covers, both ends included. */
export interface LeaveDays {
  employeeId: string;
  startOn: Day;
  endOn: Day;
}

export interface RosterWeekJson {
  week: Day;
  entries: RosterEntryJson[];
}

const auditValues = (row: RosterRow) => ({
  employee_id: row.employeeId,
  date: row.workDate,
  start_time: dhakaTime(row.startsAt),
  end_time: dhakaTime(row.endsAt),
  place: row.place,
});

const overlap = onViolation('ex_roster_entries_overlap', conflict('ROSTER_OVERLAP'));

@Injectable()
export class RosterService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly audit: AuditService,
    private readonly presence: PresenceService,
  ) {}

  /** The shifts from a Sunday to the Saturday after it, in the order they start. */
  async week(ctx: Ctx, sunday: Day): Promise<RosterWeekJson> {
    const code = weekProblem(sunday);
    if (code) throw invalid({ field: 'week', code });
    const rows = await this.db
      .select({ entry: rosterEntries, name: employees.name })
      .from(rosterEntries)
      .innerJoin(employees, eq(employees.id, rosterEntries.employeeId))
      .where(
        and(
          between(rosterEntries.workDate, sunday, addDays(sunday, 6)),
          seesEveryone(ctx) ? undefined : eq(rosterEntries.employeeId, ctx.employeeId),
        ),
      )
      .orderBy(asc(rosterEntries.startsAt), asc(employees.name), asc(rosterEntries.id));
    return { week: sunday, entries: rows.map(({ entry, name }) => rosterEntryJson(entry, name)) };
  }

  async add(ctx: Ctx, dto: CreateRosterEntryDto): Promise<RosterEntryJson> {
    const { date, start_time: start, end_time: end } = dto;
    const problems = shiftProblems({ date, start, end }, this.clock.today());
    if (problems.length > 0) throw invalid(...problems);
    return inTransaction(this.db, async (tx) => {
      const employee = await this.lockActive(tx, dto.employee_id);
      if (await this.presence.isOnLeave(tx, employee.id, date)) throw conflict('ON_LEAVE');
      const [row] = await tx
        .insert(rosterEntries)
        .values({
          employeeId: employee.id,
          workDate: date,
          startsAt: dhakaInstant(date, start),
          endsAt: dhakaInstant(date, end),
          place: dto.place,
          createdBy: ctx.employeeId,
        })
        .returning()
        .catch(overlap);
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'roster_entry',
        entityId: row.id,
        action: 'created',
        after: auditValues(row),
      });
      return rosterEntryJson(row, employee.name);
    });
  }

  async remove(ctx: Ctx, id: string): Promise<void> {
    await inTransaction(this.db, async (tx) => {
      const [row] = await tx.delete(rosterEntries).where(eq(rosterEntries.id, id)).returning();
      if (!row) throw notFound();
      await this.recordRemoval(tx, row, ctx.employeeId);
    });
  }

  /** Removes the person's shifts on the days of leave, in the approval's transaction, and answers what was removed. */
  async removeForLeave(tx: Tx, leave: LeaveDays, actorId: string): Promise<RosterRow[]> {
    const rows = await this.removeShifts(
      tx,
      leave.employeeId,
      between(rosterEntries.workDate, leave.startOn, leave.endOn),
      actorId,
    );
    return rows.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  }

  /** Removes the shifts of someone who leaves the shop, from today on. Past shifts stay in the records. */
  async removeComing(tx: Tx, employeeId: string, actorId: string): Promise<void> {
    await this.removeShifts(tx, employeeId, gte(rosterEntries.workDate, this.clock.today()), actorId);
  }

  private async removeShifts(tx: Tx, employeeId: string, days: SQL, actorId: string): Promise<RosterRow[]> {
    const rows = await tx
      .delete(rosterEntries)
      .where(and(eq(rosterEntries.employeeId, employeeId), days))
      .returning();
    for (const row of rows) await this.recordRemoval(tx, row, actorId);
    return rows;
  }

  private async recordRemoval(tx: Tx, row: RosterRow, actorId: string): Promise<void> {
    await this.audit.record(tx, {
      actorId,
      entity: 'roster_entry',
      entityId: row.id,
      action: 'removed',
      before: auditValues(row),
    });
  }

  /** Locks the person's row, so leave cannot be approved and the account cannot be closed while a shift is added. */
  private async lockActive(tx: Tx, employeeId: string) {
    const [employee] = await tx
      .select({ id: employees.id, name: employees.name, active: employees.active })
      .from(employees)
      .where(eq(employees.id, employeeId))
      .for('update');
    if (!employee?.active) throw invalid({ field: 'employee_id', code: 'INVALID' });
    return employee;
  }
}
