import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { Clock, Day } from '../common/clock';
import { Ctx } from '../common/context';
import { conflict, forbidden, invalid, notFound } from '../common/errors';
import { orderBy, Page, pageWindow, toPage } from '../common/paging';
import { isWorkingDay, nextWorkingDay } from '../common/working-days';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { customers, CustomerType, employees, enquiries, enquiryOwnerHistory, followUps } from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import { PresenceService } from '../reassignment/presence.service';
import { StallService } from '../roster/stall.service';
import { ChangeStageDto, CreateEnquiryDto, EnquiryQuery } from './enquiries.dto';
import { nextStage } from './stage.rules';

interface EnquiryJoined {
  id: string;
  customerId: string;
  customerName: string;
  customerType: CustomerType;
  title: string;
  estimatedValue: number;
  source: string;
  stage: string;
  ownerId: string | null;
  ownerName: string | null;
  waiting: boolean;
  lostReason: string | null;
  lostNote: string | null;
  closedAt: Date | null;
  nextFollowUpOn: Day | null;
  createdBy: string;
  createdAt: Date;
}

const enquiryJson = (row: EnquiryJoined) => ({
  id: row.id,
  customer_id: row.customerId,
  customer_name: row.customerName,
  customer_type: row.customerType,
  title: row.title,
  estimated_value: row.estimatedValue,
  currency: 'BDT' as const,
  source: row.source,
  stage: row.stage,
  owner: row.ownerId && row.ownerName ? { id: row.ownerId, name: row.ownerName } : null,
  waiting: row.waiting,
  lost_reason: row.lostReason,
  lost_note: row.lostNote,
  closed_at: row.closedAt,
  next_follow_up_on: row.nextFollowUpOn,
  created_by: row.createdBy,
  created_at: row.createdAt,
});

export type EnquiryJson = ReturnType<typeof enquiryJson>;

const nextFollowUpCol = sql<Day | null>`${followUps.dueOn}`;
const SORTABLE = { next_follow_up: nextFollowUpCol, created_at: enquiries.createdAt };

@Injectable()
export class EnquiriesService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly audit: AuditService,
    private readonly presence: PresenceService,
    private readonly stall: StallService,
    private readonly notices: NotificationsService,
  ) {}

  async list(ctx: Ctx, query: EnquiryQuery): Promise<Page<EnquiryJson>> {
    if (ctx.role === 'salesperson' && query.owner_id) throw forbidden();
    const ownerFilter = ctx.role === 'salesperson' ? ctx.employeeId : query.owner_id;
    const where = and(
      query.stage ? eq(enquiries.stage, query.stage) : undefined,
      ownerFilter ? eq(enquiries.ownerId, ownerFilter) : undefined,
      query.customer_id ? eq(enquiries.customerId, query.customer_id) : undefined,
      query.source ? eq(enquiries.source, query.source) : undefined,
    );
    const { limit, offset } = pageWindow(query);
    const sortSql = orderBy(query.sort, SORTABLE, 'next_follow_up');
    const rows = await this.baseSelect(this.db)
      .where(where)
      .orderBy(sortSql, asc(enquiries.id))
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(enquiries).where(where);
    return toPage(rows.map(enquiryJson), total, query);
  }

  async get(ctx: Ctx, id: string): Promise<EnquiryJson> {
    const [row] = await this.baseSelect(this.db).where(this.scopeWhere(ctx, id));
    if (!row) throw notFound();
    return enquiryJson(row);
  }

  async create(ctx: Ctx, dto: CreateEnquiryDto): Promise<EnquiryJson> {
    const today = this.clock.today();
    const dueOn = this.resolveFirstFollowUp(dto, today);
    return inTransaction(this.db, async (tx) => {
      const customer = await this.loadCustomer(tx, dto.customer_id);
      const { ownerId, notifyKind } = await this.resolveOwner(tx, ctx, dto, customer.type, today);
      const now = this.clock.now();
      const [row] = await tx
        .insert(enquiries)
        .values({
          customerId: customer.id,
          title: dto.title,
          estimatedValue: dto.estimated_value,
          source: dto.source,
          stage: 'new',
          ownerId,
          waiting: ownerId === null,
          createdBy: ctx.employeeId,
          createdAt: now,
        })
        .returning();
      await tx.insert(followUps).values({ enquiryId: row.id, ownerId, dueOn, status: 'pending', createdAt: now });
      const reason = dto.source === 'book_fair' ? 'book_fair' : 'created';
      await tx.insert(enquiryOwnerHistory).values({
        enquiryId: row.id,
        fromOwnerId: null,
        toOwnerId: ownerId,
        reason,
        actorId: ctx.employeeId,
        at: now,
      });
      await this.sendCreationNotice(tx, row.id, row.title, ownerId, notifyKind);
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'enquiry',
        entityId: row.id,
        action: 'created',
        after: { stage: row.stage, source: row.source, owner_id: ownerId, waiting: row.waiting },
      });
      const [loaded] = await this.baseSelect(tx).where(eq(enquiries.id, row.id));
      return enquiryJson(loaded);
    });
  }

  async changeStage(ctx: Ctx, id: string, dto: ChangeStageDto): Promise<EnquiryJson> {
    return inTransaction(this.db, async (tx) => {
      const [before] = await tx.select().from(enquiries).where(this.scopeWhere(ctx, id)).for('update');
      if (!before) throw notFound();
      const check = nextStage(before.stage, dto.stage, {
        storedValue: before.estimatedValue,
        estimatedValue: dto.estimated_value,
        lostReason: dto.lost_reason,
        lostNote: dto.lost_note,
      });
      if (!check.ok) {
        if (check.status === 409) throw conflict(check.code);
        throw invalid({ field: check.field, code: check.code });
      }
      const closing = dto.stage === 'won' || dto.stage === 'lost';
      const now = this.clock.now();
      await tx
        .update(enquiries)
        .set({
          stage: dto.stage,
          estimatedValue: check.estimatedValue,
          waiting: closing ? false : before.waiting,
          lostReason: dto.stage === 'lost' ? (dto.lost_reason ?? null) : null,
          lostNote: dto.stage === 'lost' ? (dto.lost_note ?? null) : null,
          closedAt: closing ? now : null,
        })
        .where(eq(enquiries.id, id));
      if (closing) {
        await tx
          .update(followUps)
          .set({ status: 'closed', completedAt: now })
          .where(and(eq(followUps.enquiryId, id), eq(followUps.status, 'pending')));
      }
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'enquiry',
        entityId: id,
        action: 'stage_changed',
        before: { stage: before.stage, estimated_value: before.estimatedValue },
        after: { stage: dto.stage, estimated_value: check.estimatedValue },
      });
      const [loaded] = await this.baseSelect(tx).where(eq(enquiries.id, id));
      return enquiryJson(loaded);
    });
  }

  private baseSelect(db: Db | Tx) {
    return db
      .select({
        id: enquiries.id,
        customerId: enquiries.customerId,
        customerName: customers.name,
        customerType: customers.type,
        title: enquiries.title,
        estimatedValue: enquiries.estimatedValue,
        source: enquiries.source,
        stage: enquiries.stage,
        ownerId: enquiries.ownerId,
        ownerName: employees.name,
        waiting: enquiries.waiting,
        lostReason: enquiries.lostReason,
        lostNote: enquiries.lostNote,
        closedAt: enquiries.closedAt,
        nextFollowUpOn: followUps.dueOn,
        createdBy: enquiries.createdBy,
        createdAt: enquiries.createdAt,
      })
      .from(enquiries)
      .innerJoin(customers, eq(enquiries.customerId, customers.id))
      .leftJoin(employees, eq(enquiries.ownerId, employees.id))
      .leftJoin(followUps, and(eq(followUps.enquiryId, enquiries.id), eq(followUps.status, 'pending')));
  }

  private scopeWhere(ctx: Ctx, id: string) {
    return ctx.role === 'salesperson'
      ? and(eq(enquiries.id, id), eq(enquiries.ownerId, ctx.employeeId))
      : eq(enquiries.id, id);
  }

  private resolveFirstFollowUp(dto: CreateEnquiryDto, today: Day): Day {
    if (dto.source === 'book_fair') {
      if (dto.first_follow_up_on !== undefined) {
        throw invalid({ field: 'first_follow_up_on', code: 'NOT_ALLOWED' });
      }
      return nextWorkingDay(today);
    }
    if (!dto.first_follow_up_on) throw invalid({ field: 'first_follow_up_on', code: 'REQUIRED' });
    if (dto.first_follow_up_on < today) throw invalid({ field: 'first_follow_up_on', code: 'IN_THE_PAST' });
    if (!isWorkingDay(dto.first_follow_up_on)) {
      throw invalid({ field: 'first_follow_up_on', code: 'NOT_A_WORKING_DAY' });
    }
    return dto.first_follow_up_on;
  }

  private async loadCustomer(tx: Tx, customerId: string) {
    const [customer] = await tx
      .select({ id: customers.id, type: customers.type })
      .from(customers)
      .where(eq(customers.id, customerId));
    if (!customer) throw invalid({ field: 'customer_id', code: 'INVALID' });
    return customer;
  }

  private async resolveOwner(
    tx: Tx,
    ctx: Ctx,
    dto: CreateEnquiryDto,
    customerType: CustomerType,
    today: Day,
  ): Promise<{ ownerId: string | null; notifyKind: 'none' | 'order_moved' | 'book_fair' | 'waiting' }> {
    if (dto.source === 'book_fair') {
      if (dto.owner_id !== undefined) throw invalid({ field: 'owner_id', code: 'NOT_ALLOWED' });
      const picked = await this.stall.pickOwner(tx, customerType);
      return { ownerId: picked, notifyKind: picked ? 'book_fair' : 'waiting' };
    }
    if (ctx.role === 'salesperson') {
      if (dto.owner_id !== undefined) throw forbidden();
      return { ownerId: ctx.employeeId, notifyKind: 'none' };
    }
    if (!dto.owner_id) throw invalid({ field: 'owner_id', code: 'REQUIRED' });
    await this.checkEligibleSalesperson(tx, dto.owner_id, customerType, today);
    return { ownerId: dto.owner_id, notifyKind: 'order_moved' };
  }

  private async checkEligibleSalesperson(tx: Tx, ownerId: string, customerType: CustomerType, today: Day) {
    const [person] = await tx.select().from(employees).where(eq(employees.id, ownerId));
    if (!person) throw invalid({ field: 'owner_id', code: 'INVALID' });
    const onLeave = await this.presence.isOnLeave(tx, ownerId, today);
    const schoolOk = customerType !== 'school' || person.trainedForSchools;
    if (!person.active || person.role !== 'salesperson' || onLeave || !schoolOk) {
      throw conflict('OWNER_NOT_ELIGIBLE');
    }
  }

  private async sendCreationNotice(
    tx: Tx,
    enquiryId: string,
    title: string,
    ownerId: string | null,
    kind: 'none' | 'order_moved' | 'book_fair' | 'waiting',
  ) {
    if (kind === 'order_moved' && ownerId) {
      await this.notices.notify(tx, {
        recipientId: ownerId,
        kind: 'order_moved',
        payload: { enquiry_id: enquiryId, title, reason: 'created' },
      });
    } else if (kind === 'book_fair' && ownerId) {
      await this.notices.notify(tx, {
        recipientId: ownerId,
        kind: 'book_fair_enquiry',
        payload: { enquiry_id: enquiryId, title },
      });
    } else if (kind === 'waiting') {
      const owners = await tx
        .select({ id: employees.id })
        .from(employees)
        .where(and(eq(employees.role, 'owner'), eq(employees.active, true)))
        .orderBy(desc(employees.createdAt));
      for (const owner of owners) {
        await this.notices.notify(tx, {
          recipientId: owner.id,
          kind: 'orders_waiting',
          payload: { enquiries: [{ enquiry_id: enquiryId, title }] },
        });
      }
    }
  }
}
