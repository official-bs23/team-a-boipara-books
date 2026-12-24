import { addDays, Clock, Day, dhakaInstant } from '../../common/clock';
import { isWorkingDay, nextWorkingDay } from '../../common/working-days';

/** The working day `count` working days after `from`, or before it when `count` is below 0. */
export function shiftWorkingDays(from: Day, count: number): Day {
  let day = from;
  for (let left = Math.abs(count); left > 0;) {
    day = addDays(day, Math.sign(count));
    if (isWorkingDay(day)) left -= 1;
  }
  return isWorkingDay(day) ? day : nextWorkingDay(day);
}

/** The month `count` months before the month of `day`, as YYYY-MM. */
export function monthsBefore(day: Day, count: number): string {
  const [year, month] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 - count, 1)).toISOString().slice(0, 7);
}

/** A time today, or this very moment when that time is still to come: demo data never lies in the future. */
export function todayAt(clock: Clock, time: string): Date {
  return new Date(Math.min(clock.now().getTime(), dhakaInstant(clock.today(), time).getTime()));
}
