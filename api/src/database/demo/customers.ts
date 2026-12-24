import { Day, dhakaInstant } from '../../common/clock';
import { Tx } from '../database';
import { contacts, customers, CustomerType } from '../schema';
import { shiftWorkingDays } from './dates';
import { StaffIds, StaffKey } from './staff';

const CUSTOMERS = {
  udayan: {
    name: 'Udayan School (demo)',
    type: 'school',
    phone: '01711-000101',
    email: 'office@udayan.test',
    contactPerson: 'Head teacher',
    address: 'Dhanmondi, Dhaka',
  },
  shishu: {
    name: 'শিশু নিকেতন বিদ্যালয় (ডেমো)',
    type: 'school',
    phone: '01711-000102',
    email: 'office@shishu.test',
    contactPerson: 'সহকারী প্রধান শিক্ষক',
    address: 'মিরপুর, ঢাকা',
  },
  pathshala: {
    name: 'Pathshala Book Corner (demo)',
    type: 'shop',
    phone: '01711-000103',
    email: 'orders@pathshala.test',
    contactPerson: 'Shop manager',
    address: 'Khulna',
  },
  anika: {
    name: 'Anika Rahman',
    type: 'person',
    phone: '01711-000104',
    email: 'anika@reader.test',
    contactPerson: 'Anika Rahman',
    address: 'Uttara, Dhaka',
  },
  hasan: {
    name: 'হাসান মাহমুদ',
    type: 'person',
    phone: '01711-000105',
    email: 'hasan@reader.test',
    contactPerson: 'হাসান মাহমুদ',
    address: 'মোহাম্মদপুর, ঢাকা',
  },
} satisfies Record<string, Omit<typeof customers.$inferInsert, 'createdAt' | 'type'> & { type: CustomerType }>;
export type CustomerKey = keyof typeof CUSTOMERS;
export type CustomerIds = Record<CustomerKey, string>;

interface DemoContact {
  customer: CustomerKey;
  kind: (typeof contacts.$inferInsert)['kind'];
  by: StaffKey;
  /** Working days before today. */
  daysAgo: number;
  note: string;
}

const CONTACTS: DemoContact[] = [
  {
    customer: 'udayan',
    kind: 'visit',
    by: 'nusrat',
    daysAgo: 3,
    note: 'Showed the class-six textbook samples; they want delivery before the term starts.',
  },
  { customer: 'udayan', kind: 'email', by: 'nusrat', daysAgo: 7, note: 'Sent the price list for the library shelf.' },
  { customer: 'udayan', kind: 'call', by: 'nusrat', daysAgo: 12, note: 'They asked for 300 class-six textbooks.' },
  { customer: 'shishu', kind: 'book_fair', by: 'rahim', daysAgo: 12, note: 'স্টলে এসে ছবি আঁকার বই দেখেছেন।' },
  { customer: 'shishu', kind: 'call', by: 'rahim', daysAgo: 2, note: 'কোটেশন পেয়েছেন, শিগগির জানাবেন।' },
  { customer: 'pathshala', kind: 'call', by: 'tanvir', daysAgo: 4, note: 'Wants ten copies of each new novel.' },
  { customer: 'pathshala', kind: 'visit', by: 'rahim', daysAgo: 9, note: 'Agreed on the titles for the gift order.' },
  { customer: 'anika', kind: 'email', by: 'nusrat', daysAgo: 5, note: 'Sent photos of the picture books.' },
  { customer: 'anika', kind: 'call', by: 'nusrat', daysAgo: 8, note: 'Found the dictionary set too expensive.' },
  { customer: 'hasan', kind: 'book_fair', by: 'tanvir', daysAgo: 12, note: 'রবীন্দ্র রচনাবলী সেট দেখে পছন্দ করেছেন।' },
  { customer: 'hasan', kind: 'call', by: 'tanvir', daysAgo: 1, note: 'বই হাতে পেয়েছেন, খুব খুশি।' },
];

export async function addCustomers(tx: Tx, staff: StaffIds, today: Day, createdAt: Date): Promise<CustomerIds> {
  const ids: Partial<CustomerIds> = {};
  for (const [key, customer] of Object.entries(CUSTOMERS)) {
    const [row] = await tx
      .insert(customers)
      .values({ ...customer, createdAt })
      .returning({ id: customers.id });
    ids[key as CustomerKey] = row.id;
  }
  const saved = ids as CustomerIds;
  await tx.insert(contacts).values(
    CONTACTS.map(({ customer, by, daysAgo, kind, note }) => ({
      customerId: saved[customer],
      kind,
      note,
      byId: staff[by],
      at: dhakaInstant(shiftWorkingDays(today, -daysAgo), '15:00'),
    })),
  );
  return saved;
}
