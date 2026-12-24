import { eq } from 'drizzle-orm';
import { addDays, Clock, Day, dhakaInstant, weekday } from '../../common/clock';
import { Tx } from '../database';
import { attendance, leaveRequests, rosterEntries } from '../schema';
import { shiftWorkingDays, todayAt } from './dates';
import { StaffIds, StaffKey } from './staff';

/** Who is at work now. Nusrat, Shirin, Jamal and Mitu can still check in. */
const HERE_TODAY = {
  kamal: '09:00',
  tanvir: '09:05',
  babul: '09:07',
  rahim: '09:12',
  selina: '09:16',
} satisfies Partial<Record<StaffKey, string>>;

/** The usual hours on the last five working days, a few minutes different every day. */
const USUAL_HOURS = {
  farhana: ['10:00', '17:00'],
  kamal: ['08:50', '18:00'],
  nusrat: ['09:00', '18:00'],
  rahim: ['09:05', '18:05'],
  tanvir: ['08:55', '18:00'],
  shirin: ['09:00', '15:10'],
  jamal: ['09:10', '18:10'],
  mitu: ['09:05', '17:55'],
  babul: ['09:00', '17:05'],
  selina: ['09:10', '18:00'],
} satisfies Partial<Record<StaffKey, [string, string]>>;

/** Jamal forgot to check out on the last working day. */
export async function addAttendance(tx: Tx, staff: StaffIds, clock: Clock): Promise<void> {
  const today = clock.today();
  const here = Object.entries(HERE_TODAY).map(([who, time]) => ({
    employeeId: staff[who as StaffKey],
    workDate: today,
    checkInAt: todayAt(clock, time),
  }));
  const later = (at: Date, minutes: number) => new Date(at.getTime() + minutes * 60_000);
  const before = [1, 2, 3, 4, 5].flatMap((daysAgo) => {
    const workDate = shiftWorkingDays(today, -daysAgo);
    return Object.entries(USUAL_HOURS).map(([who, [from, to]], index) => {
      const forgot = who === 'jamal' && daysAgo === 1;
      const minutes = ((index + 1) * (daysAgo - 1) * 3) % 11;
      return {
        employeeId: staff[who as StaffKey],
        workDate,
        checkInAt: later(dhakaInstant(workDate, from), minutes),
        checkOutAt: forgot ? null : later(dhakaInstant(workDate, to), minutes),
      };
    });
  });
  await tx.insert(attendance).values([...here, ...before]);
}

/** Shifts in the shop, by weekday from Sunday (0) to Thursday (4). */
const SHOP_SHIFTS: { who: StaffKey; days: number[]; from: string; to: string }[] = [
  { who: 'shirin', days: [0, 1, 2, 3, 4], from: '09:00', to: '15:00' },
  { who: 'jamal', days: [0, 1, 2, 3, 4], from: '15:00', to: '21:00' },
  { who: 'babul', days: [0, 1, 2, 3, 4], from: '09:00', to: '17:00' },
  { who: 'nusrat', days: [0, 2], from: '10:00', to: '18:00' },
  { who: 'tanvir', days: [1, 3], from: '10:00', to: '18:00' },
  { who: 'rahim', days: [1, 2], from: '10:00', to: '18:00' },
  { who: 'mitu', days: [0, 3], from: '11:00', to: '19:00' },
  { who: 'selina', days: [1, 3], from: '09:00', to: '17:00' },
  { who: 'kamal', days: [0, 4], from: '09:00', to: '18:00' },
];

/** Last week, this week and the next, without days of approved leave; Rahim is at the book fair stall today. */
export async function addRoster(tx: Tx, staff: StaffIds, clock: Clock): Promise<void> {
  const today = clock.today();
  const sunday = addDays(today, -weekday(today));
  const shift = (person: StaffKey, day: Day, from: string, to: string, place: 'shop' | 'book_fair_stall') => ({
    employeeId: staff[person],
    workDate: day,
    startsAt: dhakaInstant(day, from),
    endsAt: dhakaInstant(day, to),
    place,
    createdBy: staff.kamal,
  });
  const inShop = [-7, 0, 7].flatMap((week) =>
    SHOP_SHIFTS.flatMap(({ who, days, from, to }) =>
      days
        .map((offset) => addDays(sunday, week + offset))
        .filter((day) => who !== 'rahim' || day !== today)
        .map((day) => shift(who, day, from, to, 'shop')),
    ),
  );
  const approved = await tx.select().from(leaveRequests).where(eq(leaveRequests.status, 'approved'));
  const working = inShop.filter(
    ({ employeeId, workDate }) =>
      !approved.some((off) => off.employeeId === employeeId && off.startOn <= workDate && workDate <= off.endOn),
  );
  // The stall opens at 09:30, or at 08:00 when the demo itself starts before that.
  const opens = clock.now() < dhakaInstant(today, '09:30') ? '08:00' : '09:30';
  await tx.insert(rosterEntries).values([...working, shift('rahim', today, opens, '21:00', 'book_fair_stall')]);
}
