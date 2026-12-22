import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, lte } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { Clock, Day } from '../common/clock';
import { Ctx } from '../common/context';
import { conflict, invalid, notFound } from '../common/errors';
import { Page, PageQuery, pageWindow, toPage } from '../common/paging';
import { isWorkingDay, workingDaysLate } from '../common/working-days';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { customers, employees, enquiries, followUps } from '../database/schema';
import { CompleteFollowUpDto, FollowUpQuery } from './follow-ups.dto';

interface FollowUpJoined {
  id: string;
  enquiryId: string;
  enquiryTitle: string;
  customerName: string;
  ownerId: string | null;
  ownerName: string | null;
  dueOn: Day;
  status: string;
  outcome: string | null;
  completedAt: Date | null;
  createdAt: Date;
}

const followUpJson = (row: FollowUpJoined) => ({
  id: row.id,
  enquiry_id: row.enquiryId,
  enquiry_title: row.enquiryTitle,
  customer_name: row.customerName,
  owner: row.ownerId && row.ownerName ? { id: row.ownerId, name: row.ownerName } : null,
  due_on: row.dueOn,
  status: row.status,
  outcome: row.outcome,
  completed_at: row.completedAt,
  created_at: row.createdAt,
});

export type FollowUpJson = ReturnType<typeof followUpJson>;

@Injectable()
export class FollowUpsService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly audit: AuditService,
  ) {}

  async list(ctx: Ctx, query: FollowUpQuery): Promise<Page<FollowUpJson>> {
    const today = this.clock.today();
    const where = and(
      eq(followUps.status, 'pending'),
      ctx.role === 'salesperson' ? eq(followUps.ownerId, ctx.employeeId) : undefined,
      query.due === 'today' ? lte(followUps.dueOn, today) : undefined,
    );
    const { limit, offset } = pageWindow(query);
    const rows = await this.baseSelect(this.db)
      .where(where)
      .orderBy(asc(followUps.dueOn), asc(followUps.id))
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(followUps).where(where);
    return toPage(rows.map(followUpJson), total, query);
  }

  async late(query: PageQuery) {
    const today = this.clock.today();
    const rows = await this.baseSelect(this.db)
      .where(eq(followUps.status, 'pending'))
      .orderBy(asc(followUps.dueOn), asc(followUps.id));
    const lateRows = rows
      .map((row) => ({ ...followUpJson(row), working_days_late: workingDaysLate(row.dueOn, today) }))
      .filter((row) => row.working_days_late >= 2);
    const { limit, offset } = pageWindow(query);
    return toPage(lateRows.slice(offset, offset + limit), lateRows.length, query);
  }

  async complete(ctx: Ctx, id: string, dto: CompleteFollowUpDto) {
    const today = this.clock.today();
    return inTransaction(this.db, async (tx) => {
      const [fu] = await tx.select().from(followUps).where(eq(followUps.id, id)).for('update');
      if (!fu) throw notFound();
      if (ctx.role === 'salesperson' && fu.ownerId !== ctx.employeeId) throw notFound();
      if (fu.status !== 'pending') throw conflict('FOLLOW_UP_CLOSED');
      const [order] = await tx.select({ stage: enquiries.stage }).from(enquiries).where(eq(enquiries.id, fu.enquiryId));
      const open = order.stage === 'new' || order.stage === 'quotation';
      const nextDue = open ? this.validateNextDate(dto.next_follow_up_on, today) : null;
      const now = this.clock.now();
      await tx
        .update(followUps)
        .set({ status: 'done', outcome: dto.outcome, completedAt: now })
        .where(eq(followUps.id, id));
      let nextId: string | null = null;
      if (nextDue) {
        const [created] = await tx
          .insert(followUps)
          .values({ enquiryId: fu.enquiryId, ownerId: fu.ownerId, dueOn: nextDue, status: 'pending', createdAt: now })
          .returning({ id: followUps.id });
        nextId = created.id;
      }
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'follow_up',
        entityId: id,
        action: 'completed',
        after: { enquiry_id: fu.enquiryId, next_due_on: nextDue },
      });
      const [completed] = await this.baseSelect(tx).where(eq(followUps.id, id));
      const next = nextId ? (await this.baseSelect(tx).where(eq(followUps.id, nextId)))[0] : null;
      return { completed: followUpJson(completed), next: next ? followUpJson(next) : null };
    });
  }

  private validateNextDate(value: string | undefined, today: Day): Day {
    if (!value) throw invalid({ field: 'next_follow_up_on', code: 'REQUIRED' });
    const day = value as Day;
    if (day <= today) throw invalid({ field: 'next_follow_up_on', code: 'IN_THE_PAST' });
    if (!isWorkingDay(day)) throw invalid({ field: 'next_follow_up_on', code: 'NOT_A_WORKING_DAY' });
    return day;
  }

  private baseSelect(db: Db | Tx) {
    return db
      .select({
        id: followUps.id,
        enquiryId: followUps.enquiryId,
        enquiryTitle: enquiries.title,
        customerName: customers.name,
        ownerId: followUps.ownerId,
        ownerName: employees.name,
        dueOn: followUps.dueOn,
        status: followUps.status,
        outcome: followUps.outcome,
        completedAt: followUps.completedAt,
        createdAt: followUps.createdAt,
      })
      .from(followUps)
      .innerJoin(enquiries, eq(followUps.enquiryId, enquiries.id))
      .innerJoin(customers, eq(enquiries.customerId, customers.id))
      .leftJoin(employees, eq(followUps.ownerId, employees.id));
  }
}
