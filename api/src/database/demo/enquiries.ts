import { Clock, dhakaInstant } from '../../common/clock';
import { nextWorkingDay } from '../../common/working-days';
import { Tx } from '../database';
import {
  auditEvents,
  enquiries,
  enquiryOwnerHistory,
  EnquiryStage,
  followUps,
  notifications,
  OwnerChangeReason,
} from '../schema';
import { CustomerIds } from './customers';
import { monthsBefore, shiftWorkingDays, todayAt } from './dates';
import { CLOSED_BEFORE, ClosedEnquiry, DemoEnquiry, ENQUIRIES } from './enquiry-list';
import { StaffIds } from './staff';

export interface DemoShop {
  staff: StaffIds;
  customers: CustomerIds;
  clock: Clock;
}

type EnquiryRow = typeof enquiries.$inferSelect;

interface OwnerStep {
  from: string | null;
  to: string | null;
  reason: OwnerChangeReason;
  by: string;
  at: Date;
  /** The notice the new owner got, if any. */
  notice?: 'read' | 'unread';
}

export async function addEnquiries(tx: Tx, shop: DemoShop): Promise<void> {
  for (const [index, demo] of ENQUIRIES.entries()) await addThisMonth(tx, shop, demo, index);
  for (const demo of CLOSED_BEFORE) await addClosedBefore(tx, shop, demo);
  await addWaiting(tx, shop);
}

/** An enquiry of the last few weeks, with the stages and owners it has been through. */
async function addThisMonth(tx: Tx, { staff, customers, clock }: DemoShop, demo: DemoEnquiry, index: number) {
  const today = clock.today();
  const { firstOwner = demo.owner, createdBy = firstOwner, moved } = demo;
  const firstDay = dhakaInstant(shiftWorkingDays(today, -12), '11:00');
  const createdAt = demo.cameToday ? todayAt(clock, demo.cameToday) : new Date(firstDay.getTime() + index * 3_600_000);
  const closedAt = isClosed(demo.stage) ? dhakaInstant(shiftWorkingDays(today, -1), '16:00') : null;
  const enquiry = await addEnquiry(tx, {
    customerId: customers[demo.customer],
    title: demo.title,
    estimatedValue: demo.taka,
    source: demo.source,
    stage: demo.stage,
    ownerId: staff[demo.owner],
    lostReason: demo.lostReason,
    closedAt,
    createdBy: staff[createdBy],
    createdAt,
  });
  const reason = demo.source === 'book_fair' ? 'book_fair' : 'created';
  const notice = demo.cameToday ? 'unread' : 'read';
  const toldOwner = reason === 'book_fair' || createdBy !== firstOwner;
  await addOwnerStep(tx, enquiry, {
    from: null,
    to: staff[firstOwner],
    reason,
    by: staff[createdBy],
    at: createdAt,
    notice: toldOwner ? notice : undefined,
  });
  if (moved) {
    await addOwnerStep(tx, enquiry, {
      from: staff[firstOwner],
      to: staff[demo.owner],
      reason: moved.reason,
      by: staff.kamal,
      at: moved.today ? todayAt(clock, moved.today) : dhakaInstant(shiftWorkingDays(today, -11), '10:00'),
      notice: moved.today ? 'unread' : 'read',
    });
  }
  await addStages(tx, enquiry, dhakaInstant(shiftWorkingDays(today, -6), '12:00'));
  await addFollowUps(tx, enquiry, shiftWorkingDays(today, demo.due ?? -1), demo.outcome);
}

/** Each older order came in on the 5th of its month and was closed on a working day soon after the 15th. */
async function addClosedBefore(tx: Tx, { staff, customers, clock }: DemoShop, demo: ClosedEnquiry) {
  const { monthsAgo, customer, owner, taka, ...order } = demo;
  const month = monthsBefore(clock.today(), monthsAgo);
  const ownerId = staff[owner];
  const createdAt = dhakaInstant(`${month}-05`, '11:00');
  const closedOn = shiftWorkingDays(`${month}-15`, 1);
  const enquiry = await addEnquiry(tx, {
    ...order,
    customerId: customers[customer],
    estimatedValue: taka,
    stage: order.lostReason ? 'lost' : 'won',
    ownerId,
    closedAt: dhakaInstant(closedOn, '16:00'),
    createdBy: ownerId,
    createdAt,
  });
  await addOwnerStep(tx, enquiry, { from: null, to: ownerId, reason: 'created', by: ownerId, at: createdAt });
  await addStages(tx, enquiry, dhakaInstant(shiftWorkingDays(`${month}-08`, 1), '12:00'));
  await addFollowUps(tx, enquiry, closedOn, 'Sent the price list');
}

/** It came in at the stall after the check-ins but before Rahim's shift there, so nobody could take it. */
async function addWaiting(tx: Tx, { staff, customers, clock }: DemoShop) {
  const at = todayAt(clock, '09:20');
  const enquiry = await addEnquiry(tx, {
    customerId: customers.hasan,
    title: 'Comics and colouring books',
    estimatedValue: 6_500,
    source: 'book_fair',
    stage: 'new',
    ownerId: null,
    waiting: true,
    createdBy: staff.tanvir,
    createdAt: at,
  });
  await addOwnerStep(tx, enquiry, { from: null, to: null, reason: 'book_fair', by: staff.tanvir, at });
  await addFollowUps(tx, enquiry, nextWorkingDay(clock.today()));
  await tx.insert(notifications).values({
    recipientId: staff.farhana,
    kind: 'orders_waiting',
    payload: { enquiries: [{ enquiry_id: enquiry.id, title: enquiry.title }] },
    createdAt: at,
  });
}

const isClosed = (stage: EnquiryStage) => stage === 'won' || stage === 'lost';

async function addEnquiry(tx: Tx, values: typeof enquiries.$inferInsert): Promise<EnquiryRow> {
  const [row] = await tx.insert(enquiries).values(values).returning();
  return row;
}

async function addOwnerStep(tx: Tx, { id: enquiryId, title }: EnquiryRow, step: OwnerStep): Promise<void> {
  const { from: fromOwnerId, to: toOwnerId, reason, by: actorId, at, notice } = step;
  await tx.insert(enquiryOwnerHistory).values({ enquiryId, fromOwnerId, toOwnerId, reason, actorId, at });
  if (!notice || !toOwnerId) return;
  const about = { enquiry_id: enquiryId, title };
  await tx.insert(notifications).values({
    recipientId: toOwnerId,
    kind: reason === 'book_fair' ? 'book_fair_enquiry' : 'order_moved',
    payload: reason === 'book_fair' ? about : { ...about, reason },
    readAt: notice === 'read' ? at : null,
    createdAt: at,
  });
}

/** The way from new to the stage it is in now, as the history of the enquiry tells it. */
async function addStages(tx: Tx, enquiry: EnquiryRow, quotedAt: Date): Promise<void> {
  const { id: entityId, stage, estimatedValue: estimated_value, lostReason, closedAt } = enquiry;
  if (stage === 'new') return;
  const event = { actorId: enquiry.createdBy, entity: 'enquiry', entityId, action: 'stage_changed' };
  await tx.insert(auditEvents).values({
    ...event,
    before: { stage: 'new', estimated_value },
    after: { stage: 'quotation', estimated_value },
    at: quotedAt,
  });
  if (!closedAt) return;
  await tx.insert(auditEvents).values({
    ...event,
    actorId: enquiry.ownerId!,
    before: { stage: 'quotation', estimated_value },
    after: { stage, estimated_value, ...(lostReason && { lost_reason: lostReason }) },
    at: closedAt,
  });
}

/** The follow-up that is open now, or was when the enquiry closed, after the one with an outcome. */
async function addFollowUps(tx: Tx, enquiry: EnquiryRow, dueOn: string, outcome?: string): Promise<void> {
  const { id: enquiryId, ownerId, createdAt, closedAt } = enquiry;
  const doneAt = new Date(createdAt.getTime() + 24 * 3_600_000);
  if (outcome) {
    await tx.insert(followUps).values({
      enquiryId,
      ownerId,
      dueOn: nextWorkingDay(createdAt.toISOString().slice(0, 10)),
      status: 'done',
      outcome,
      completedAt: doneAt,
      createdAt,
    });
  }
  await tx.insert(followUps).values({
    enquiryId,
    ownerId,
    dueOn,
    status: closedAt ? 'closed' : 'pending',
    completedAt: closedAt,
    createdAt: outcome ? doneAt : createdAt,
  });
}
