import { addDays, Day, weekday } from './clock';

const FRIDAY = 5;
const SATURDAY = 6;

/** The shop's working week runs from Sunday to Thursday. */
export function isWorkingDay(day: Day): boolean {
  const number = weekday(day);
  return number !== FRIDAY && number !== SATURDAY;
}

/** The first working day after `day`. */
export function nextWorkingDay(day: Day): Day {
  let next = addDays(day, 1);
  while (!isWorkingDay(next)) next = addDays(next, 1);
  return next;
}

/** Working days from `start` to `end`, both included; 0 when `end` is before `start`. */
export function countWorkingDays(start: Day, end: Day): number {
  let count = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (isWorkingDay(day)) count += 1;
  }
  return count;
}

/** The latest due date that is at least `days` working days late today: every date up to it is, none after it. */
export function lateSince(today: Day, days: number): Day {
  let dueOn = today;
  while (workingDaysLate(dueOn, today) < days) dueOn = addDays(dueOn, -1);
  return dueOn;
}

/** Working days that passed after `dueOn`, up to and including `today`: due Thursday, read on Monday, is 2. */
export function workingDaysLate(dueOn: Day, today: Day): number {
  return countWorkingDays(addDays(dueOn, 1), today);
}
