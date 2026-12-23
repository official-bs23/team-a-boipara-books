import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, lte } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { Clock, Day } from '../common/clock';
import { Ctx } from '../common/context';
import { conflict, invalid, notFound } from '../common/errors';
import { orderBy, Page, PageQuery, pageWindow, toPage } from '../common/paging';
import { isWorkingDay, lateSince, workingDaysLate } from '../common/working-days';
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

const SORTABLE = { due_on: followUps.dueOn, created_at: followUps.createdAt };

/** Working days after the due date before a follow-up counts as late (decision D-5). */
const LATE_AFTER = 2;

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
      .orderBy(orderBy(query.sort, SORTABLE, 'due_on'), asc(followUps.id))
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(followUps).where(where);
    return toPage(rows.map(followUpJson), total, query);
  }

  async late(query: PageQuery) {
    const today = this.clock.today();
    const where = and(eq(followUps.status, 'pending'), lte(followUps.dueOn, lateSince(today, LATE_AFTER)));
    const { limit, offset } = pageWindow(query);
    const rows = await this.baseSelect(this.db)
      .where(where)
      .orderBy(orderBy(query.sort, SORTABLE, 'due_on'), asc(followUps.id))
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(followUps).where(where);
    const data = rows.map((row) => ({ ...followUpJson(row), working_days_late: workingDaysLate(row.dueOn, today) }));
    return toPage(data, total, query);
  }

  async complete(ctx: Ctx, id: string, dto: CompleteFollowUpDto) {
    const today = this.clock.today();
    return inTransaction(this.db, async (tx) => {
      const { fu, order } = await this.lockWithEnquiry(tx, id);
      if (ctx.role === 'salesperson' && fu.ownerId !== ctx.employeeId) throw notFound();
      if (fu.status !== 'pending') throw conflict('FOLLOW_UP_CLOSED');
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

  /** Locks the enquiry before its follow-up, like every change of stage or owner, so they wait for each other. */
  private async lockWithEnquiry(tx: Tx, id: string) {
    const [order] = await tx
      .select({ stage: enquiries.stage })
      .from(enquiries)
      .where(inArray(enquiries.id, tx.select({ id: followUps.enquiryId }).from(followUps).where(eq(followUps.id, id))))
      .for('update');
    const [fu] = await tx.select().from(followUps).where(eq(followUps.id, id)).for('update');
    if (!order || !fu) throw notFound();
    return { fu, order };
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
