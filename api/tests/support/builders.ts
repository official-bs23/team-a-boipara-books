import argon2 from 'argon2';
import { Day, dhakaInstant } from '../../src/common/clock';
import { Ctx, Role } from '../../src/common/context';
import {
  attendance,
  customers,
  CustomerType,
  employees,
  enquiries,
  EnquiryStage,
  followUps,
  leaveRequests,
  LeaveStatus,
  rosterEntries,
  RosterPlace,
} from '../../src/database/schema';
import { TestApp } from './test-app';

/*
 * Rows for tests, saved straight in the database. A test names only what it is about; the rest has a default.
 */

export const TEST_PASSWORD = 'correct-horse-battery';
let passwordHash: Promise<string> | undefined;
const hashOnce = () => (passwordHash ??= argon2.hash(TEST_PASSWORD, { type: argon2.argon2id }));

let sequence = 0;
const next = () => (sequence += 1);

export interface Person {
  id: string;
  name: string;
  email: string;
  ctx: Ctx;
  /** For `t.http.get(path).set(person.auth)`. */
  auth: { Authorization: string };
}

/** An employee who is already signed in. */
export async function createEmployee(
  t: TestApp,
  role: Role,
  options: { name?: string; trained?: boolean; yearlyLeaveDays?: number; active?: boolean } = {},
): Promise<Person> {
  const n = next();
  const [row] = await t.db
    .insert(employees)
    .values({
      name: options.name ?? `Person ${n}`,
      department: 'Sales',
      role,
      email: `${role}.${n}@boipara.test`,
      passwordHash: await hashOnce(),
      trainedForSchools: options.trained,
      yearlyLeaveDays: options.yearlyLeaveDays,
      active: options.active,
      createdAt: t.clock.now(),
    })
    .returning();
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    ctx: { employeeId: row.id, role },
    auth: { Authorization: `Bearer ${t.tokenFor(row.id)}` },
  };
}

export async function createCustomer(t: TestApp, type: CustomerType = 'person', name = `Customer ${next()}`) {
  const [row] = await t.db
    .insert(customers)
    .values({ name, type, phone: `01711-${String(next()).padStart(6, '0')}`, createdAt: t.clock.now() })
    .returning();
  return row;
}

/** An enquiry with one pending follow-up. Without an owner it is waiting; won and lost ones are closed now. */
export async function createEnquiry(
  t: TestApp,
  options: {
    owner?: Person;
    createdBy: Person;
    customerId?: string;
    customerType?: CustomerType;
    title?: string;
    stage?: EnquiryStage;
    taka?: number;
    dueOn?: Day;
  },
) {
  const { owner, stage = 'new' } = options;
  const open = stage === 'new' || stage === 'quotation';
  const now = t.clock.now();
  const [row] = await t.db
    .insert(enquiries)
    .values({
      customerId: options.customerId ?? (await createCustomer(t, options.customerType)).id,
      title: options.title ?? `Order ${next()}`,
      estimatedValue: options.taka ?? 5_000,
      source: 'phone',
      stage,
      ownerId: owner?.id,
      waiting: open && !owner,
      lostReason: stage === 'lost' ? 'price' : null,
      closedAt: open ? null : now,
      createdBy: options.createdBy.id,
      createdAt: now,
    })
    .returning();
  await t.db.insert(followUps).values({
    enquiryId: row.id,
    ownerId: owner?.id,
    dueOn: options.dueOn ?? t.clock.today(),
    status: open ? 'pending' : 'closed',
    createdAt: now,
  });
  return row;
}

export async function createLeave(
  t: TestApp,
  person: Person,
  startOn: Day,
  endOn: Day,
  status: LeaveStatus = 'approved',
) {
  const [row] = await t.db
    .insert(leaveRequests)
    .values({ employeeId: person.id, startOn, endOn, days: 1, reason: 'Family', status, createdAt: t.clock.now() })
    .returning();
  return row;
}

/** Attendance today: in at `from` ("09:00"), and out at `to` when it is given. */
export async function checkIn(t: TestApp, person: Person, from = '09:00', to?: string) {
  const workDate = t.clock.today();
  const [row] = await t.db
    .insert(attendance)
    .values({
      employeeId: person.id,
      workDate,
      checkInAt: dhakaInstant(workDate, from),
      checkOutAt: to ? dhakaInstant(workDate, to) : null,
    })
    .returning();
  return row;
}

export async function createShift(
  t: TestApp,
  person: Person,
  day: Day,
  from: string,
  to: string,
  place: RosterPlace = 'shop',
) {
  const [row] = await t.db
    .insert(rosterEntries)
    .values({
      employeeId: person.id,
      workDate: day,
      startsAt: dhakaInstant(day, from),
      endsAt: dhakaInstant(day, to),
      place,
      createdBy: person.id,
    })
    .returning();
  return row;
}
