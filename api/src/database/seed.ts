import argon2 from 'argon2';
import { addDays, Clock, Day, dhakaInstant, weekday } from '../common/clock';
import { Role } from '../common/context';
import { countWorkingDays, isWorkingDay, nextWorkingDay } from '../common/working-days';
import { Db, Tx } from './database';
import {
  attendance,
  contacts,
  customers,
  CustomerType,
  employees,
  enquiries,
  enquiryOwnerHistory,
  EnquiryStage,
  followUps,
  leaveRequests,
  LostReason,
  rosterEntries,
  settings,
} from './schema';

/*
 * Invented demo data only: no real people, shops, schools or phone numbers.
 * It is ready for the two stories the shop asked for:
 * 1. Nusrat holds an open school order and has asked for leave. Rahim (trained for schools) and Tanvir
 *    (not trained, fewer orders) are at work. When Kamal approves the leave, the school order goes to Rahim.
 * 2. Rahim is on shift at the book fair stall today, so an enquiry from the stall goes to him.
 */
const STAFF = {
  farhana: { name: 'Farhana Kabir', role: 'owner', department: 'Management' },
  kamal: { name: 'Kamal Uddin', role: 'manager', department: 'Management' },
  nusrat: { name: 'Nusrat Jahan', role: 'salesperson', department: 'Sales' },
  rahim: { name: 'Rahim Mia', role: 'salesperson', department: 'Sales', trained: true },
  tanvir: { name: 'Tanvir Ahmed', role: 'salesperson', department: 'Sales' },
  shirin: { name: 'শিরিন আক্তার', role: 'staff', department: 'Cash counter' },
  jamal: { name: 'Jamal Hossain', role: 'staff', department: 'Cash counter' },
  mitu: { name: 'Mitu Das', role: 'staff', department: 'Cash counter' },
  babul: { name: 'বাবুল মিয়া', role: 'staff', department: 'Store' },
  selina: { name: 'Selina Begum', role: 'staff', department: 'Store' },
} satisfies Record<string, { name: string; role: Role; department: string; trained?: boolean }>;
type StaffKey = keyof typeof STAFF;

const CUSTOMERS = {
  udayan: {
    name: 'Udayan School (demo)',
    type: 'school',
    phone: '01711-000101',
    contactPerson: 'Head teacher',
    address: 'Dhanmondi, Dhaka',
  },
  shishu: { name: 'শিশু নিকেতন বিদ্যালয় (ডেমো)', type: 'school', phone: '01711-000102', address: 'মিরপুর, ঢাকা' },
  pathshala: { name: 'Pathshala Book Corner (demo)', type: 'shop', phone: '01711-000103', address: 'Khulna' },
  anika: { name: 'Anika Rahman', type: 'person', phone: '01711-000104' },
  hasan: { name: 'হাসান মাহমুদ', type: 'person', phone: '01711-000105' },
} satisfies Record<string, Omit<typeof customers.$inferInsert, 'createdAt' | 'type'> & { type: CustomerType }>;
type CustomerKey = keyof typeof CUSTOMERS;

interface DemoEnquiry {
  title: string;
  customer: CustomerKey;
  owner: StaffKey;
  taka: number;
  stage: EnquiryStage;
  source: 'shop' | 'phone' | 'online' | 'book_fair';
  /** Working days from today to the pending follow-up; below 0 is overdue. Open enquiries only. */
  due?: number;
  lostReason?: LostReason;
}

const ENQUIRIES: DemoEnquiry[] = [
  {
    title: '300 class-six textbooks',
    customer: 'udayan',
    owner: 'nusrat',
    taka: 120_000,
    stage: 'quotation',
    source: 'phone',
    due: 1,
  },
  {
    title: 'Story books for the reading corner',
    customer: 'anika',
    owner: 'nusrat',
    taka: 4_500,
    stage: 'new',
    source: 'shop',
    due: 0,
  },
  {
    title: '150 drawing books and crayons',
    customer: 'shishu',
    owner: 'rahim',
    taka: 38_000,
    stage: 'quotation',
    source: 'phone',
    due: 2,
  },
  {
    title: 'Library shelf refill',
    customer: 'udayan',
    owner: 'rahim',
    taka: 65_000,
    stage: 'new',
    source: 'online',
    due: -3,
  },
  {
    title: 'Monthly novels order',
    customer: 'pathshala',
    owner: 'tanvir',
    taka: 22_000,
    stage: 'new',
    source: 'phone',
    due: 0,
  },
  { title: 'Eid gift books', customer: 'pathshala', owner: 'rahim', taka: 54_000, stage: 'won', source: 'shop' },
  { title: 'রবীন্দ্র রচনাবলী সেট', customer: 'hasan', owner: 'tanvir', taka: 9_800, stage: 'won', source: 'book_fair' },
  {
    title: 'Dictionary set for the office',
    customer: 'anika',
    owner: 'nusrat',
    taka: 7_200,
    stage: 'lost',
    source: 'online',
    lostReason: 'price',
  },
];

/** The working day `count` working days after `from`, or before it when `count` is below 0. */
function shiftWorkingDays(from: Day, count: number): Day {
  let day = from;
  for (let left = Math.abs(count); left > 0;) {
    day = addDays(day, Math.sign(count));
    if (isWorkingDay(day)) left -= 1;
  }
  return isWorkingDay(day) ? day : nextWorkingDay(day);
}

/** Fills an empty database and answers true; leaves a database that has employees alone and answers false. */
export async function seed(db: Db, password: string, clock: Clock): Promise<boolean> {
  if ((await db.$count(employees)) > 0) return false;
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await db.transaction(async (tx) => {
    const today = clock.today();
    const start = dhakaInstant(addDays(today, -60), '10:00');
    const staff = await addStaff(tx, passwordHash, start);
    await tx.insert(settings).values({ key: 'open_orders_cap', value: 15, updatedAt: start });
    await addCustomersAndEnquiries(tx, staff, today);
    await addLeave(tx, staff, today);
    await addAttendance(tx, staff, clock);
    await addRoster(tx, staff, today);
  });
  return true;
}

type StaffIds = Record<StaffKey, string>;

async function addStaff(tx: Tx, passwordHash: string, createdAt: Date): Promise<StaffIds> {
  const ids: Partial<StaffIds> = {};
  for (const [key, person] of Object.entries(STAFF)) {
    const { name, role, department } = person;
    const trainedForSchools = 'trained' in person;
    const [row] = await tx
      .insert(employees)
      .values({ name, role, department, trainedForSchools, email: `${key}@boipara.test`, passwordHash, createdAt })
      .returning({ id: employees.id });
    ids[key as StaffKey] = row.id;
  }
  return ids as StaffIds;
}

async function addCustomersAndEnquiries(tx: Tx, staff: StaffIds, today: Day): Promise<void> {
  const createdAt = dhakaInstant(shiftWorkingDays(today, -12), '11:00');
  const customerIds: Record<string, string> = {};
  for (const [key, customer] of Object.entries(CUSTOMERS)) {
    const [row] = await tx
      .insert(customers)
      .values({ ...customer, createdAt })
      .returning({ id: customers.id });
    customerIds[key] = row.id;
  }
  for (const [index, demo] of ENQUIRIES.entries()) {
    const ownerId = staff[demo.owner];
    const closed = demo.stage === 'won' || demo.stage === 'lost';
    const at = new Date(createdAt.getTime() + index * 3_600_000);
    const [enquiry] = await tx
      .insert(enquiries)
      .values({
        customerId: customerIds[demo.customer],
        title: demo.title,
        estimatedValue: demo.taka,
        source: demo.source,
        stage: demo.stage,
        ownerId,
        lostReason: demo.lostReason,
        closedAt: closed ? dhakaInstant(shiftWorkingDays(today, -1), '16:00') : null,
        createdBy: ownerId,
        createdAt: at,
      })
      .returning({ id: enquiries.id });
    const enquiryId = enquiry.id;
    await tx
      .insert(enquiryOwnerHistory)
      .values({ enquiryId, toOwnerId: ownerId, reason: 'created', actorId: ownerId, at });
    await tx.insert(followUps).values({
      enquiryId,
      ownerId,
      dueOn: shiftWorkingDays(today, demo.due ?? -2),
      status: closed ? 'closed' : 'pending',
      createdAt: at,
    });
  }
  await tx.insert(contacts).values({
    customerId: customerIds.udayan,
    kind: 'visit',
    note: 'Showed the class-six textbook samples; they want delivery before the term starts.',
    byId: staff.nusrat,
    at: dhakaInstant(shiftWorkingDays(today, -3), '15:00'),
  });
}

/** Nusrat's leave waits for approval; Selina's was approved last month. Both stay inside one calendar year. */
async function addLeave(tx: Tx, staff: StaffIds, today: Day): Promise<void> {
  const inThreeDays = shiftWorkingDays(today, 2);
  const start = inThreeDays.slice(0, 4) === today.slice(0, 4) ? inThreeDays : today;
  const sameYearEnd = `${start.slice(0, 4)}-12-31`;
  const wanted = shiftWorkingDays(start, 2);
  const end = wanted < sameYearEnd ? wanted : sameYearEnd;
  const past = shiftWorkingDays(today, -25);
  await tx.insert(leaveRequests).values([
    {
      employeeId: staff.nusrat,
      startOn: start,
      endOn: end,
      days: Math.max(countWorkingDays(start, end), 1),
      reason: 'Family wedding in Rajshahi',
      createdAt: dhakaInstant(shiftWorkingDays(today, -1), '12:00'),
    },
    {
      employeeId: staff.selina,
      startOn: past,
      endOn: past,
      days: 1,
      reason: 'Doctor visit',
      status: 'approved',
      decidedBy: staff.kamal,
      decidedAt: dhakaInstant(addDays(past, -3), '12:00'),
      createdAt: dhakaInstant(addDays(past, -4), '12:00'),
    },
  ]);
}

/** Rahim and Tanvir are at work now. Jamal forgot to check out on the last working day. */
async function addAttendance(tx: Tx, staff: StaffIds, clock: Clock): Promise<void> {
  const today = clock.today();
  const lastDay = shiftWorkingDays(today, -1);
  const now = clock.now().getTime();
  const arrived = (minutesPastNine: number) =>
    new Date(Math.min(now, dhakaInstant(today, '09:00').getTime() + minutesPastNine * 60_000));
  await tx.insert(attendance).values([
    { employeeId: staff.kamal, workDate: today, checkInAt: arrived(0) },
    { employeeId: staff.tanvir, workDate: today, checkInAt: arrived(5) },
    { employeeId: staff.rahim, workDate: today, checkInAt: arrived(12) },
    { employeeId: staff.jamal, workDate: lastDay, checkInAt: dhakaInstant(lastDay, '09:10') },
    {
      employeeId: staff.shirin,
      workDate: lastDay,
      checkInAt: dhakaInstant(lastDay, '09:00'),
      checkOutAt: dhakaInstant(lastDay, '18:00'),
    },
  ]);
}

/** This week, Sunday to Thursday, in the shop; Rahim is at the book fair stall all of today. */
async function addRoster(tx: Tx, staff: StaffIds, today: Day): Promise<void> {
  const sunday = addDays(today, -weekday(today));
  const shift = (person: StaffKey, day: Day, from: string, to: string, place: 'shop' | 'book_fair_stall') => ({
    employeeId: staff[person],
    workDate: day,
    startsAt: dhakaInstant(day, from),
    endsAt: dhakaInstant(day, to),
    place,
    createdBy: staff.kamal,
  });
  const inShop = [0, 1, 2, 3, 4]
    .map((offset) => addDays(sunday, offset))
    .flatMap((day) => [
      shift('shirin', day, '09:00', '15:00', 'shop'),
      shift('jamal', day, '15:00', '21:00', 'shop'),
      shift('babul', day, '09:00', '17:00', 'shop'),
    ]);
  await tx.insert(rosterEntries).values([...inShop, shift('rahim', today, '08:00', '21:00', 'book_fair_stall')]);
}
