import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, gte, isNull, lt, or, sql, sum } from 'drizzle-orm';
import { Clock, dhakaMonthRange, Month } from '../common/clock';
import { Ctx, seesEveryone } from '../common/context';
import { invalid } from '../common/errors';
import { DATABASE, Db } from '../database/database';
import { employees, enquiries, enquiryOwnerHistory } from '../database/schema';
import { buildReport, EnquiryGroup, Report } from './report.rules';

const FIRST_MONTH = '2000-01';

export interface ReportJson {
  month: Month;
  currency: 'BDT';
  rows: Report['rows'];
  /** Null for a salesperson, who sees only their own row. */
  unowned: Report['unowned'] | null;
  team: Report['team'] | null;
}

@Injectable()
export class ReportsService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
  ) {}

  async enquiries(ctx: Ctx, month = this.thisMonth()): Promise<ReportJson> {
    if (month > this.thisMonth()) throw invalid({ field: 'month', code: 'IN_THE_FUTURE' });
    if (month < FIRST_MONTH) throw invalid({ field: 'month', code: 'OUT_OF_RANGE' });
    const own = seesEveryone(ctx) ? undefined : ctx.employeeId;
    const people = await this.db
      .select({ id: employees.id, name: employees.name, role: employees.role, active: employees.active })
      .from(employees)
      .where(own ? eq(employees.id, own) : undefined)
      .orderBy(sql`${employees.role} = 'salesperson' desc`, asc(employees.name), asc(employees.id));
    const { rows, unowned, team } = buildReport(people, await this.groups(month, own));
    return { month, currency: 'BDT', rows, unowned: own ? null : unowned, team: own ? null : team };
  }

  private thisMonth(): Month {
    return this.clock.today().slice(0, 7);
  }

  /**
   * Everything closed in the month or open at its end, grouped by owner. A closed enquiry belongs to its owner,
   * which cannot change any more; an open one to who held it at the end of the month, read from the owner history.
   */
  private async groups(month: Month, ownerId?: string): Promise<EnquiryGroup[]> {
    const { startUtc, endUtc } = dhakaMonthRange(month);
    const heldBy = this.db
      .selectDistinctOn([enquiryOwnerHistory.enquiryId], {
        enquiryId: enquiryOwnerHistory.enquiryId,
        ownerId: enquiryOwnerHistory.toOwnerId,
      })
      .from(enquiryOwnerHistory)
      .where(lt(enquiryOwnerHistory.at, endUtc))
      .orderBy(enquiryOwnerHistory.enquiryId, desc(enquiryOwnerHistory.at), desc(enquiryOwnerHistory.id))
      .as('held_by');
    const closed = sql`${enquiries.closedAt} < ${endUtc.toISOString()}::timestamptz`;
    const facts = this.db
      .select({
        // An enquiry without any history has kept the owner it has now.
        owner: sql<string | null>`case when ${closed} or ${heldBy.enquiryId} is null
          then ${enquiries.ownerId} else ${heldBy.ownerId} end`.as('owner'),
        outcome: sql<EnquiryGroup['outcome']>`case when ${closed} then ${enquiries.stage} else 'open' end`.as(
          'outcome',
        ),
        lostReason: sql<EnquiryGroup['lostReason']>`case when ${closed} then ${enquiries.lostReason} end`.as('reason'),
        value: enquiries.estimatedValue,
      })
      .from(enquiries)
      .leftJoin(heldBy, eq(heldBy.enquiryId, enquiries.id))
      .where(and(lt(enquiries.createdAt, endUtc), or(isNull(enquiries.closedAt), gte(enquiries.closedAt, startUtc))))
      .as('facts');
    return this.db
      .select({
        ownerId: facts.owner,
        outcome: facts.outcome,
        lostReason: facts.lostReason,
        count: count(),
        value: sum(facts.value).mapWith(Number),
      })
      .from(facts)
      .where(ownerId ? eq(facts.owner, ownerId) : undefined)
      .groupBy(facts.owner, facts.outcome, facts.lostReason);
  }
}
