import { sql } from 'drizzle-orm';
import {
  AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { ROLES } from '../common/context';
import { uuidv7 } from '../common/ids';

/*
 * The whole schema lives here, because every module shares it. Times have no database default:
 * the code passes `clock.now()`, so tests and demos control them.
 * Drizzle cannot describe two kinds of rule, so they are in drizzle/0001_overlaps_and_history.sql:
 * no overlapping shifts or leave, and history that cannot be changed.
 */

const id = () => uuid('id').primaryKey().$defaultFn(uuidv7);
const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const day = (name: string) => date(name, { mode: 'string' });
const employeeRef = (name: string) => uuid(name).references((): AnyPgColumn => employees.id);

const oneOf = (column: AnyPgColumn, values: readonly string[]) =>
  sql`${column} in (${sql.raw(values.map((value) => `'${value}'`).join(', '))})`;

export const CUSTOMER_TYPES = ['school', 'shop', 'person'] as const;
export const CONTACT_KINDS = ['call', 'visit', 'email', 'book_fair'] as const;
export const ENQUIRY_SOURCES = ['shop', 'phone', 'online', 'book_fair'] as const;
export const ENQUIRY_STAGES = ['new', 'quotation', 'won', 'lost'] as const;
export const OPEN_STAGES = ['new', 'quotation'] as const;
export const LOST_REASONS = ['price', 'bought_elsewhere', 'no_response', 'not_available', 'other'] as const;
export const OWNER_CHANGE_REASONS = [
  'created',
  'book_fair',
  'leave_approved',
  'cap_reached',
  'owner_on_leave',
  'check_in',
  'manual',
] as const;
export const FOLLOW_UP_STATUSES = ['pending', 'done', 'moved', 'closed'] as const;
export const LEAVE_STATUSES = ['pending', 'approved', 'refused', 'cancelled'] as const;
export const ROSTER_PLACES = ['shop', 'book_fair_stall'] as const;
export const NOTICE_KINDS = [
  'order_moved',
  'book_fair_enquiry',
  'orders_waiting',
  'leave_decided',
  'leave_requested',
] as const;

export type CustomerType = (typeof CUSTOMER_TYPES)[number];
export type EnquiryStage = (typeof ENQUIRY_STAGES)[number];
export type LostReason = (typeof LOST_REASONS)[number];
export type OwnerChangeReason = (typeof OWNER_CHANGE_REASONS)[number];
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];
export type RosterPlace = (typeof ROSTER_PLACES)[number];
export type NoticeKind = (typeof NOTICE_KINDS)[number];

export const employees = pgTable(
  'employees',
  {
    id: id(),
    name: text('name').notNull(),
    department: text('department').notNull(),
    role: text('role', { enum: ROLES }).notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    trainedForSchools: boolean('trained_for_schools').notNull().default(false),
    yearlyLeaveDays: integer('yearly_leave_days').notNull().default(20),
    active: boolean('active').notNull().default(true),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_employees_email').on(sql`lower(${t.email})`),
    check('ck_employees_role', oneOf(t.role, ROLES)),
    check('ck_employees_trained_is_salesperson', sql`not ${t.trainedForSchools} or ${t.role} = 'salesperson'`),
    check('ck_employees_yearly_leave_days', sql`${t.yearlyLeaveDays} between 0 and 40`),
  ],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: id(),
    employeeId: employeeRef('employee_id').notNull(),
    familyId: uuid('family_id').notNull(),
    tokenHash: text('token_hash').notNull().unique('uq_refresh_tokens_token_hash'),
    expiresAt: instant('expires_at').notNull(),
    revokedAt: instant('revoked_at'),
  },
  (t) => [
    index('idx_refresh_tokens_family_id').on(t.familyId),
    index('idx_refresh_tokens_employee_id').on(t.employeeId),
  ],
);

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: integer('value').notNull(),
  updatedAt: instant('updated_at').notNull(),
});

export const customers = pgTable(
  'customers',
  {
    id: id(),
    name: text('name').notNull(),
    type: text('type', { enum: CUSTOMER_TYPES }).notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    address: text('address'),
    contactPerson: text('contact_person'),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [index('idx_customers_type').on(t.type), check('ck_customers_type', oneOf(t.type, CUSTOMER_TYPES))],
);

export const contacts = pgTable(
  'contacts',
  {
    id: id(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    kind: text('kind', { enum: CONTACT_KINDS }).notNull(),
    note: text('note').notNull(),
    byId: employeeRef('by_id').notNull(),
    at: instant('at').notNull(),
  },
  (t) => [
    index('idx_contacts_customer_id_at').on(t.customerId, t.at),
    check('ck_contacts_kind', oneOf(t.kind, CONTACT_KINDS)),
  ],
);

export const enquiries = pgTable(
  'enquiries',
  {
    id: id(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    title: text('title').notNull(),
    /** Whole taka. */
    estimatedValue: integer('estimated_value').notNull(),
    source: text('source', { enum: ENQUIRY_SOURCES }).notNull(),
    stage: text('stage', { enum: ENQUIRY_STAGES }).notNull().default('new'),
    ownerId: employeeRef('owner_id'),
    waiting: boolean('waiting').notNull().default(false),
    lostReason: text('lost_reason', { enum: LOST_REASONS }),
    lostNote: text('lost_note'),
    closedAt: instant('closed_at'),
    createdBy: employeeRef('created_by').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [
    index('idx_enquiries_owner_id_stage').on(t.ownerId, t.stage),
    index('idx_enquiries_customer_id').on(t.customerId),
    index('idx_enquiries_closed_at').on(t.closedAt),
    index('idx_enquiries_waiting')
      .on(t.createdAt)
      .where(sql`${t.waiting}`),
    check('ck_enquiries_stage', oneOf(t.stage, ENQUIRY_STAGES)),
    check('ck_enquiries_source', oneOf(t.source, ENQUIRY_SOURCES)),
    check('ck_enquiries_estimated_value', sql`${t.estimatedValue} >= 0`),
    check(
      'ck_enquiries_owner_or_waiting',
      sql`case when ${t.stage} in ('new', 'quotation') then ${t.waiting} = (${t.ownerId} is null) else not ${t.waiting} end`,
    ),
    check('ck_enquiries_closed_at', sql`(${t.stage} in ('won', 'lost')) = (${t.closedAt} is not null)`),
    check('ck_enquiries_lost_reason', sql`(${t.stage} = 'lost') = (${t.lostReason} is not null)`),
    check('ck_enquiries_lost_reason_known', oneOf(t.lostReason, LOST_REASONS)),
    check(
      'ck_enquiries_lost_note',
      sql`${t.lostReason} is distinct from 'other' or length(trim(coalesce(${t.lostNote}, ''))) > 0`,
    ),
  ],
);

/** Who held an order, from when and why. A null owner means the order was waiting. */
export const enquiryOwnerHistory = pgTable(
  'enquiry_owner_history',
  {
    id: id(),
    enquiryId: uuid('enquiry_id')
      .notNull()
      .references(() => enquiries.id),
    fromOwnerId: employeeRef('from_owner_id'),
    toOwnerId: employeeRef('to_owner_id'),
    reason: text('reason', { enum: OWNER_CHANGE_REASONS }).notNull(),
    actorId: employeeRef('actor_id').notNull(),
    at: instant('at').notNull(),
  },
  (t) => [
    index('idx_enquiry_owner_history_enquiry_id_at').on(t.enquiryId, t.at),
    check('ck_enquiry_owner_history_reason', oneOf(t.reason, OWNER_CHANGE_REASONS)),
  ],
);

export const followUps = pgTable(
  'follow_ups',
  {
    id: id(),
    enquiryId: uuid('enquiry_id')
      .notNull()
      .references(() => enquiries.id),
    /** Null while the enquiry is waiting for an owner. */
    ownerId: employeeRef('owner_id'),
    dueOn: day('due_on').notNull(),
    status: text('status', { enum: FOLLOW_UP_STATUSES }).notNull().default('pending'),
    outcome: text('outcome'),
    completedAt: instant('completed_at'),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_follow_ups_one_pending')
      .on(t.enquiryId)
      .where(sql`${t.status} = 'pending'`),
    index('idx_follow_ups_due_on')
      .on(t.dueOn)
      .where(sql`${t.status} = 'pending'`),
    check('ck_follow_ups_status', oneOf(t.status, FOLLOW_UP_STATUSES)),
  ],
);

export const leaveRequests = pgTable(
  'leave_requests',
  {
    id: id(),
    employeeId: employeeRef('employee_id').notNull(),
    startOn: day('start_on').notNull(),
    endOn: day('end_on').notNull(),
    /** Working days asked for. */
    days: integer('days').notNull(),
    /** Working days used up before the leave was cancelled. */
    daysTaken: integer('days_taken'),
    reason: text('reason').notNull(),
    status: text('status', { enum: LEAVE_STATUSES }).notNull().default('pending'),
    decidedBy: employeeRef('decided_by'),
    decidedAt: instant('decided_at'),
    note: text('note'),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [
    index('idx_leave_requests_employee_id_status').on(t.employeeId, t.status),
    check('ck_leave_requests_status', oneOf(t.status, LEAVE_STATUSES)),
    check('ck_leave_requests_dates', sql`${t.endOn} >= ${t.startOn}`),
    check('ck_leave_requests_days', sql`${t.days} > 0`),
  ],
);

export const attendance = pgTable(
  'attendance',
  {
    id: id(),
    employeeId: employeeRef('employee_id').notNull(),
    workDate: day('work_date').notNull(),
    checkInAt: instant('check_in_at').notNull(),
    checkOutAt: instant('check_out_at'),
  },
  (t) => [
    unique('uq_attendance_employee_id_work_date').on(t.employeeId, t.workDate),
    index('idx_attendance_work_date').on(t.workDate),
    check('ck_attendance_times', sql`${t.checkOutAt} >= ${t.checkInAt}`),
  ],
);

export const rosterEntries = pgTable(
  'roster_entries',
  {
    id: id(),
    employeeId: employeeRef('employee_id').notNull(),
    workDate: day('work_date').notNull(),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    place: text('place', { enum: ROSTER_PLACES }).notNull(),
    createdBy: employeeRef('created_by').notNull(),
  },
  (t) => [
    index('idx_roster_entries_work_date').on(t.workDate),
    check('ck_roster_entries_place', oneOf(t.place, ROSTER_PLACES)),
    check('ck_roster_entries_times', sql`${t.endsAt} > ${t.startsAt}`),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    recipientId: employeeRef('recipient_id').notNull(),
    kind: text('kind', { enum: NOTICE_KINDS }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    readAt: instant('read_at'),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [
    index('idx_notifications_recipient_id_created_at').on(t.recipientId, t.createdAt),
    check('ck_notifications_kind', oneOf(t.kind, NOTICE_KINDS)),
  ],
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: id(),
    actorId: employeeRef('actor_id').notNull(),
    entity: text('entity').notNull(),
    entityId: uuid('entity_id'),
    action: text('action').notNull(),
    before: jsonb('before').$type<Record<string, unknown>>(),
    after: jsonb('after').$type<Record<string, unknown>>(),
    at: instant('at').notNull(),
  },
  (t) => [index('idx_audit_events_entity_entity_id_at').on(t.entity, t.entityId, t.at)],
);
