import { Inject, Injectable } from '@nestjs/common';
import { and, asc, between, eq } from 'drizzle-orm';
import { addDays, Day, dhakaIso } from '../common/clock';
import { Ctx, seesEveryone } from '../common/context';
import { invalid } from '../common/errors';
import { DATABASE, Db } from '../database/database';
import { employees, rosterEntries } from '../database/schema';
import { weekProblem } from './roster.rules';

type RosterRow = typeof rosterEntries.$inferSelect;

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

export interface RosterWeekJson {
  week: Day;
  entries: RosterEntryJson[];
}

@Injectable()
export class RosterService {
  constructor(@Inject(DATABASE) private readonly db: Db) {}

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
}
