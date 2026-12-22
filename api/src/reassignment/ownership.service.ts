import { Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { Clock } from '../common/clock';
import { conflict, notFound } from '../common/errors';
import { nextWorkingDay } from '../common/working-days';
import { Db, Tx } from '../database/database';
import {
  customers,
  employees,
  enquiries,
  enquiryOwnerHistory,
  followUps,
  OPEN_STAGES,
  OwnerChangeReason,
} from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';

/** An order without an owner, as the API answers it. */
export interface WaitingOrder {
  enquiry_id: string;
  title: string;
  customer_name: string;
}

/** An order that moved to someone, as the API answers it. */
export interface MovedOrder extends WaitingOrder {
  to_name: string;
}

interface OwnerChange {
  enquiryId: string;
  reason: OwnerChangeReason;
  /** Who caused the change: the approver, the person checking in, the manager. */
  actorId: string;
}

export interface Assignment extends OwnerChange {
  toId: string;
  /** An automatic move starts again on the next working day; a move by hand keeps the date. */
  followUp: 'next_working_day' | 'keep_date';
}

/**
 * The only place that changes who owns an open enquiry (rule AD-2). Every change also moves the follow-up,
 * tells the new owner and adds to the owner history, in the caller's transaction.
 * It does not check that the new owner may take the enquiry; the caller has done that.
 */
@Injectable()
export class OwnershipService {
  constructor(
    private readonly clock: Clock,
    private readonly audit: AuditService,
    private readonly notices: NotificationsService,
  ) {}

  /** Open enquiries this person owns now. */
  openCount(tx: Db | Tx, employeeId: string): Promise<number> {
    return tx.$count(enquiries, and(eq(enquiries.ownerId, employeeId), inArray(enquiries.stage, OPEN_STAGES)));
  }

  async assign(tx: Tx, { toId, followUp, ...change }: Assignment): Promise<MovedOrder> {
    const order = await this.lockOpen(tx, change.enquiryId);
    const [to] = await tx.select({ name: employees.name }).from(employees).where(eq(employees.id, toId));
    if (!to) throw notFound();
    const moved = { enquiry_id: order.id, title: order.title, customer_name: order.customerName, to_name: to.name };
    if (order.ownerId === toId) return moved;
    await tx.update(enquiries).set({ ownerId: toId, waiting: false }).where(eq(enquiries.id, order.id));
    if (followUp === 'keep_date') await this.passFollowUp(tx, order.id, toId);
    else await this.restartFollowUp(tx, order.id, toId);
    await this.remember(tx, change, order.ownerId, toId);
    await this.notices.notify(tx, {
      recipientId: toId,
      kind: 'order_moved',
      payload: { enquiry_id: order.id, title: order.title, reason: change.reason },
    });
    return moved;
  }

  /** Leaves the enquiry without an owner. Its follow-up stays pending, so the order shows up as late. */
  async setWaiting(tx: Tx, change: OwnerChange): Promise<WaitingOrder> {
    const order = await this.lockOpen(tx, change.enquiryId);
    if (order.ownerId !== null) {
      await tx.update(enquiries).set({ ownerId: null, waiting: true }).where(eq(enquiries.id, order.id));
      await this.passFollowUp(tx, order.id, null);
      await this.remember(tx, change, order.ownerId, null);
    }
    return { enquiry_id: order.id, title: order.title, customer_name: order.customerName };
  }

  private async lockOpen(tx: Tx, enquiryId: string) {
    const [order] = await tx
      .select({
        id: enquiries.id,
        title: enquiries.title,
        stage: enquiries.stage,
        ownerId: enquiries.ownerId,
        customerName: customers.name,
      })
      .from(enquiries)
      .innerJoin(customers, eq(customers.id, enquiries.customerId))
      .where(eq(enquiries.id, enquiryId))
      .for('update', { of: enquiries });
    if (!order) throw notFound();
    if (order.stage === 'won' || order.stage === 'lost') throw conflict('ENQUIRY_CLOSED');
    return order;
  }

  private async passFollowUp(tx: Tx, enquiryId: string, ownerId: string | null): Promise<void> {
    await tx
      .update(followUps)
      .set({ ownerId })
      .where(and(eq(followUps.enquiryId, enquiryId), eq(followUps.status, 'pending')));
  }

  private async restartFollowUp(tx: Tx, enquiryId: string, ownerId: string): Promise<void> {
    const now = this.clock.now();
    await tx
      .update(followUps)
      .set({ status: 'moved', completedAt: now })
      .where(and(eq(followUps.enquiryId, enquiryId), eq(followUps.status, 'pending')));
    await tx
      .insert(followUps)
      .values({ enquiryId, ownerId, dueOn: nextWorkingDay(this.clock.today()), createdAt: now });
  }

  private async remember(tx: Tx, change: OwnerChange, fromId: string | null, toId: string | null): Promise<void> {
    const { enquiryId, reason, actorId } = change;
    await tx
      .insert(enquiryOwnerHistory)
      .values({ enquiryId, fromOwnerId: fromId, toOwnerId: toId, reason, actorId, at: this.clock.now() });
    await this.audit.record(tx, {
      actorId,
      entity: 'enquiry',
      entityId: enquiryId,
      action: 'owner_changed',
      before: { owner_id: fromId },
      after: { owner_id: toId, reason },
    });
  }
}
