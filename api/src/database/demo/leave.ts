import { Day, dhakaInstant } from '../../common/clock';
import { countWorkingDays } from '../../common/working-days';
import { Tx } from '../database';
import { leaveRequests, LeaveStatus, notifications } from '../schema';
import { shiftWorkingDays } from './dates';
import { STAFF, StaffIds, StaffKey } from './staff';

interface DemoLeave {
  who: StaffKey;
  /** Working days from today to the first day off; below 0 is in the past. */
  from: number;
  /** Working days off, fewer when the year ends first. */
  days: number;
  reason: string;
  status: LeaveStatus;
  /** What the approver wrote. */
  note?: string;
  /** The person has not read the answer yet. */
  unread?: boolean;
}

const REQUESTS: DemoLeave[] = [
  { who: 'nusrat', from: 2, days: 3, reason: 'Family wedding in Rajshahi', status: 'pending' },
  {
    who: 'nusrat',
    from: -10,
    days: 1,
    reason: 'Moving to a new flat',
    status: 'approved',
    note: 'Good luck with the move.',
  },
  { who: 'nusrat', from: -20, days: 2, reason: 'Trip to Sylhet', status: 'cancelled' },
  {
    who: 'rahim',
    from: 1,
    days: 2,
    reason: 'Visit to my village',
    status: 'refused',
    note: 'The book fair stall needs you. Please choose days after the fair.',
    unread: true,
  },
  { who: 'rahim', from: -16, days: 1, reason: 'Bank work', status: 'approved' },
  { who: 'tanvir', from: -14, days: 2, reason: 'Fever', status: 'approved', note: 'Get well soon.' },
  {
    who: 'kamal',
    from: -18,
    days: 2,
    reason: "Parents' visit",
    status: 'approved',
    note: 'Farhana covers the approvals.',
  },
  { who: 'shirin', from: -12, days: 1, reason: 'সন্তানের স্কুলে অনুষ্ঠান', status: 'approved', unread: true },
  { who: 'jamal', from: -11, days: 1, reason: 'Exam', status: 'approved', note: 'All the best.', unread: true },
  { who: 'mitu', from: -13, days: 2, reason: 'Family visit', status: 'approved', unread: true },
  { who: 'babul', from: -15, days: 1, reason: 'চোখের ডাক্তার', status: 'approved', unread: true },
  { who: 'selina', from: -25, days: 1, reason: 'Doctor visit', status: 'approved', unread: true },
];

/** The days off, inside one calendar year as the rules ask. */
function daysOff(today: Day, { from, days }: DemoLeave) {
  const wanted = shiftWorkingDays(today, from);
  const startOn = from < 0 || wanted.slice(0, 4) === today.slice(0, 4) ? wanted : today;
  const yearEnd = `${startOn.slice(0, 4)}-12-31`;
  const last = shiftWorkingDays(startOn, days - 1);
  const endOn = last < yearEnd ? last : yearEnd;
  return { startOn, endOn, days: Math.max(countWorkingDays(startOn, endOn), 1) };
}

/** Requests in every status, each with the notices it has caused. Nusrat's newest one waits for Kamal. */
export async function addLeave(tx: Tx, staff: StaffIds, today: Day): Promise<void> {
  for (const demo of REQUESTS) {
    const { who, reason, status, note } = demo;
    const off = daysOff(today, demo);
    const asked = Math.min(demo.from - 3, -1);
    const pending = status === 'pending';
    const createdAt = dhakaInstant(shiftWorkingDays(today, asked), '12:00');
    const decidedAt = dhakaInstant(shiftWorkingDays(today, Math.min(demo.from - 1, -1)), '10:00');
    const approver = who === 'kamal' ? staff.farhana : staff.kamal;
    const [leave] = await tx
      .insert(leaveRequests)
      .values({
        ...off,
        employeeId: staff[who],
        reason,
        status,
        note,
        createdAt,
        ...(!pending && status !== 'cancelled' && { decidedBy: approver, decidedAt }),
        ...(status === 'cancelled' && { daysTaken: 0 }),
      })
      .returning({ id: leaveRequests.id });
    const about = {
      leave_id: leave.id,
      employee_id: staff[who],
      employee_name: STAFF[who].name,
      start_on: off.startOn,
      end_on: off.endOn,
    };
    await tx.insert(notifications).values({
      recipientId: approver,
      kind: 'leave_requested',
      payload: { ...about, days: off.days },
      readAt: pending ? null : decidedAt,
      createdAt,
    });
    if (pending) continue;
    await tx.insert(notifications).values({
      recipientId: status === 'cancelled' ? approver : staff[who],
      kind: 'leave_decided',
      payload: { ...about, status },
      readAt: demo.unread ? null : decidedAt,
      createdAt: decidedAt,
    });
  }
}
