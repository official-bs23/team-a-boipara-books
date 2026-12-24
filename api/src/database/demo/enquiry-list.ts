import { EnquiryStage, LostReason, OwnerChangeReason } from '../schema';
import { CustomerKey } from './customers';
import { StaffKey } from './staff';

export interface DemoEnquiry {
  title: string;
  customer: CustomerKey;
  owner: StaffKey;
  taka: number;
  stage: EnquiryStage;
  source: 'shop' | 'phone' | 'online' | 'book_fair';
  /** Working days from today to the pending follow-up; below 0 is overdue. Open enquiries only. */
  due?: number;
  lostReason?: LostReason;
  /** What the last follow-up brought. */
  outcome?: string;
  /** Who had it first, when that is not the owner now. */
  firstOwner?: StaffKey;
  /** Who typed it in, when that is not the first owner. */
  createdBy?: StaffKey;
  /** The time it came in today; without it, it came in some weeks ago. */
  cameToday?: string;
  /** Why it went from the first owner to the owner now, and at what time today if it was today. */
  moved?: { reason: OwnerChangeReason; today?: string };
}

export const ENQUIRIES: DemoEnquiry[] = [
  {
    title: '300 class-six textbooks',
    customer: 'udayan',
    owner: 'nusrat',
    taka: 120_000,
    stage: 'quotation',
    source: 'phone',
    due: 1,
    outcome: 'They liked the samples and asked for a price.',
  },
  {
    title: 'Story books for the reading corner',
    customer: 'anika',
    owner: 'nusrat',
    taka: 4_500,
    stage: 'new',
    source: 'shop',
    due: 0,
    createdBy: 'kamal',
    cameToday: '09:40',
  },
  {
    title: '150 drawing books and crayons',
    customer: 'shishu',
    owner: 'rahim',
    taka: 38_000,
    stage: 'quotation',
    source: 'book_fair',
    due: 2,
    outcome: 'Asked for crayons as well.',
  },
  {
    title: 'Library shelf refill',
    customer: 'udayan',
    owner: 'rahim',
    taka: 65_000,
    stage: 'new',
    source: 'online',
    due: -3,
    firstOwner: 'nusrat',
    moved: { reason: 'manual', today: '09:25' },
  },
  {
    title: 'Monthly novels order',
    customer: 'pathshala',
    owner: 'tanvir',
    taka: 22_000,
    stage: 'new',
    source: 'phone',
    due: 0,
    firstOwner: 'rahim',
    moved: { reason: 'manual', today: '09:30' },
  },
  {
    title: 'Eid gift books',
    customer: 'pathshala',
    owner: 'rahim',
    taka: 36_000,
    stage: 'won',
    source: 'shop',
    outcome: 'Agreed on the titles.',
    firstOwner: 'nusrat',
    moved: { reason: 'leave_approved' },
  },
  { title: 'Winter reading list', customer: 'anika', owner: 'nusrat', taka: 18_000, stage: 'won', source: 'shop' },
  { title: 'রবীন্দ্র রচনাবলী সেট', customer: 'hasan', owner: 'tanvir', taka: 9_800, stage: 'won', source: 'book_fair' },
  {
    title: 'Dictionary set for the office',
    customer: 'anika',
    owner: 'nusrat',
    taka: 7_200,
    stage: 'lost',
    source: 'online',
    lostReason: 'price',
    outcome: 'Finds the price too high.',
  },
];

/** Orders closed in the five months before this one, so the charts and the report have something to show. */
export interface ClosedEnquiry {
  title: string;
  customer: CustomerKey;
  owner: StaffKey;
  taka: number;
  source: DemoEnquiry['source'];
  monthsAgo: number;
  lostReason?: LostReason;
  /** Only with the reason `other`. */
  lostNote?: string;
}

export const CLOSED_BEFORE: ClosedEnquiry[] = [
  { title: 'Reading club novels', customer: 'pathshala', owner: 'rahim', taka: 13_000, source: 'shop', monthsAgo: 5 },
  {
    title: 'Exercise books for class two',
    customer: 'shishu',
    owner: 'nusrat',
    taka: 12_500,
    source: 'phone',
    monthsAgo: 5,
  },
  {
    title: 'Science encyclopedia set',
    customer: 'anika',
    owner: 'tanvir',
    taka: 9_000,
    source: 'online',
    monthsAgo: 5,
    lostReason: 'not_available',
  },
  { title: 'Atlases and wall maps', customer: 'udayan', owner: 'nusrat', taka: 17_000, source: 'phone', monthsAgo: 4 },
  {
    title: 'Poetry shelf for the club',
    customer: 'pathshala',
    owner: 'tanvir',
    taka: 15_400,
    source: 'shop',
    monthsAgo: 4,
  },
  {
    title: 'Prize books for sports day',
    customer: 'udayan',
    owner: 'rahim',
    taka: 20_000,
    source: 'phone',
    monthsAgo: 3,
  },
  {
    title: 'Picture books for the nursery',
    customer: 'shishu',
    owner: 'nusrat',
    taka: 11_000,
    source: 'online',
    monthsAgo: 3,
    lostReason: 'bought_elsewhere',
  },
  {
    title: 'Durga Puja special issues',
    customer: 'pathshala',
    owner: 'tanvir',
    taka: 21_000,
    source: 'shop',
    monthsAgo: 2,
  },
  { title: 'English grammar books', customer: 'udayan', owner: 'nusrat', taka: 20_000, source: 'phone', monthsAgo: 2 },
  {
    title: 'Teacher guides for the new term',
    customer: 'shishu',
    owner: 'rahim',
    taka: 22_000,
    source: 'phone',
    monthsAgo: 1,
  },
  { title: 'Humayun Ahmed collection', customer: 'hasan', owner: 'tanvir', taka: 24_500, source: 'shop', monthsAgo: 1 },
  {
    title: 'Reference books for the library',
    customer: 'udayan',
    owner: 'rahim',
    taka: 42_000,
    source: 'online',
    monthsAgo: 1,
    lostReason: 'price',
  },
  {
    title: 'Crime novels for the shelf',
    customer: 'pathshala',
    owner: 'tanvir',
    taka: 5_000,
    source: 'shop',
    monthsAgo: 5,
  },
  {
    title: 'Spelling books for class one',
    customer: 'shishu',
    owner: 'rahim',
    taka: 9_000,
    source: 'phone',
    monthsAgo: 4,
  },
  { title: 'Cookery books', customer: 'anika', owner: 'nusrat', taka: 9_500, source: 'online', monthsAgo: 3 },
  { title: 'Travel guides', customer: 'hasan', owner: 'tanvir', taka: 7_000, source: 'shop', monthsAgo: 3 },
  { title: 'Science kits and guides', customer: 'shishu', owner: 'rahim', taka: 11_000, source: 'phone', monthsAgo: 2 },
  { title: 'Birthday book boxes', customer: 'anika', owner: 'nusrat', taka: 12_000, source: 'online', monthsAgo: 1 },
  {
    title: 'Diaries for the new year',
    customer: 'pathshala',
    owner: 'tanvir',
    taka: 8_000,
    source: 'phone',
    monthsAgo: 1,
    lostReason: 'other',
    lostNote: 'They print their own diaries this year.',
  },
  {
    title: 'Story time picture cards',
    customer: 'shishu',
    owner: 'nusrat',
    taka: 6_000,
    source: 'online',
    monthsAgo: 2,
    lostReason: 'no_response',
  },
];
