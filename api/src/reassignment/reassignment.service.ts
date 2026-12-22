import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, exists, inArray, or, SQL } from 'drizzle-orm';
import { orderBy, Page, PageQuery, pageWindow, toPage } from '../common/paging';
import { DATABASE, Db, Tx } from '../database/database';
import { attendance, customers, employees, enquiries, followUps, leaveRequests, OPEN_STAGES } from '../database/schema';
import { SettingsService } from '../employees/settings.service';
import { NotificationsService } from '../notifications/notifications.service';
import { isEligible, pickColleague } from './colleague.rules';
import { MovedOrder, OwnershipService, WaitingOrder } from './ownership.service';
import { PresenceService } from './presence.service';

export type LeaveRow = typeof leaveRequests.$inferSelect;
export type AttendanceRow = typeof attendance.$inferSelect;

export interface MoveResult {
  moved: MovedOrder[];
  waiting: WaitingOrder[];
}

/** An order without an owner in the manager's list. */
export interface UnownedOrder {
  id: string;
  title: string;
  customer: { id: string; name: string; type: string };
  source: string;
  stage: string;
  estimated_value: number;
  next_follow_up_on: string | null;
  created_at: Date;
}

const SORTABLE = { created_at: enquiries.createdAt, next_follow_up: followUps.dueOn };
const isOpen = inArray(enquiries.stage, OPEN_STAGES);
const pendingFollowUp = and(eq(followUps.enquiryId, enquiries.id), eq(followUps.status, 'pending'));

/**
 * Orders are never left with someone who is away. The leave and attendance modules call the first two methods
 * inside their own transaction, after `PresenceService.lockSalespeople`, so either everything is saved or nothing.
 */
@Injectable()
export class ReassignmentService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly presence: PresenceService,
    private readonly ownership: OwnershipService,
    private readonly settings: SettingsService,
    private readonly notices: NotificationsService,
  ) {}

  /** After leave is approved: each open order of the person goes to a colleague at work, or waits. */
  async onLeaveApproved(tx: Tx, leave: LeaveRow): Promise<MoveResult> {
    const { employeeId: person, decidedBy: actorId } = leave;
    if (!actorId) throw new Error('Save the approval, with who decided, before moving the orders');
    const orders = await this.lockOrders(tx, eq(enquiries.ownerId, person), asc(followUps.dueOn));
    const candidates = await this.presence.candidates(tx, { except: person });
    const managerId = await this.presence.managerAtHand(tx, { except: person });
    const cap = await this.settings.openOrdersCap(tx);
    const result: MoveResult = { moved: [], waiting: [] };
    for (const { id: enquiryId, customerType } of orders) {
      const choice = pickColleague(candidates, customerType, cap, managerId);
      if (choice.kind === 'wait') {
        result.waiting.push(await this.ownership.setWaiting(tx, { enquiryId, reason: 'leave_approved', actorId }));
        continue;
      }
      const reason = choice.kind === 'manager' ? 'cap_reached' : 'leave_approved';
      const move = { enquiryId, toId: choice.id, reason, actorId, followUp: 'next_working_day' } as const;
      result.moved.push(await this.ownership.assign(tx, move));
      const chosen = candidates.find(({ id }) => id === choice.id);
      if (chosen) chosen.openCount += 1;
    }
    await this.tellShopOwner(tx, result.waiting);
    return result;
  }

  /**
   * After a check-in by anyone: orders held by someone on leave today start waiting. Then the person who
   * checked in takes the waiting orders they are eligible for, oldest first, up to the cap.
   */
  async onCheckIn(tx: Tx, arrival: AttendanceRow): Promise<MoveResult> {
    const actorId = arrival.employeeId;
    const ownerIsAway = inArray(
      enquiries.ownerId,
      tx
        .select({ id: employees.id })
        .from(employees)
        .where(exists(this.presence.onLeaveToday(tx))),
    );
    const orders = await this.lockOrders(tx, or(enquiries.waiting, ownerIsAway), asc(enquiries.createdAt));
    const [person] = (await this.presence.candidates(tx)).filter(({ id }) => id === actorId);
    const cap = await this.settings.openOrdersCap(tx);
    const result: MoveResult = { moved: [], waiting: [] };
    const newlyWaiting: WaitingOrder[] = [];
    for (const { id: enquiryId, ownerId, customerType } of orders) {
      const order = await this.ownership.setWaiting(tx, { enquiryId, reason: 'owner_on_leave', actorId });
      if (person && person.openCount < cap && isEligible(person, customerType)) {
        const move = { enquiryId, toId: actorId, reason: 'check_in', actorId, followUp: 'next_working_day' } as const;
        result.moved.push(await this.ownership.assign(tx, move));
        person.openCount += 1;
        continue;
      }
      result.waiting.push(order);
      if (ownerId) newlyWaiting.push(order);
    }
    await this.tellShopOwner(tx, newlyWaiting);
    return result;
  }

  /** Orders without an owner, oldest first. */
  async unowned(query: PageQuery): Promise<Page<UnownedOrder>> {
    const where = and(enquiries.waiting, isOpen);
    const { limit, offset } = pageWindow(query);
    const rows = await this.db
      .select({
        id: enquiries.id,
        title: enquiries.title,
        customer: { id: customers.id, name: customers.name, type: customers.type },
        source: enquiries.source,
        stage: enquiries.stage,
        estimated_value: enquiries.estimatedValue,
        next_follow_up_on: followUps.dueOn,
        created_at: enquiries.createdAt,
      })
      .from(enquiries)
      .innerJoin(customers, eq(customers.id, enquiries.customerId))
      .leftJoin(followUps, pendingFollowUp)
      .where(where)
      .orderBy(orderBy(query.sort, SORTABLE, 'created_at'), enquiries.id)
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(enquiries).where(where);
    return toPage(rows, total, query);
  }

  /** Locks the open orders in id order (rule AD-4), then reads them in the order they are handled. */
  private async lockOrders(tx: Tx, which: SQL | undefined, order: SQL) {
    const locked = await tx
      .select({ id: enquiries.id })
      .from(enquiries)
      .where(and(isOpen, which))
      .orderBy(asc(enquiries.id))
      .for('update');
    if (locked.length === 0) return [];
    const ids = locked.map(({ id }) => id);
    return tx
      .select({ id: enquiries.id, ownerId: enquiries.ownerId, customerType: customers.type })
      .from(enquiries)
      .innerJoin(customers, eq(customers.id, enquiries.customerId))
      .leftJoin(followUps, pendingFollowUp)
      .where(inArray(enquiries.id, ids))
      .orderBy(order, asc(enquiries.id));
  }

  /** One notice that lists every order nobody could take. */
  private async tellShopOwner(tx: Tx, waiting: WaitingOrder[]): Promise<void> {
    if (waiting.length === 0) return;
    const owners = await tx
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.role, 'owner'), eq(employees.active, true)));
    const payload = { enquiries: waiting.map(({ enquiry_id, title }) => ({ enquiry_id, title })) };
    for (const { id } of owners) await this.notices.notify(tx, { recipientId: id, kind: 'orders_waiting', payload });
  }
}
