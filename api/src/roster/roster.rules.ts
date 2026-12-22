import { Day, weekday } from '../common/clock';
import { FieldErrorCode } from '../common/messages';

/** A wall-clock time in Dhaka on the hour or the half hour, such as 09:30. */
export const HALF_HOUR = /^([01]\d|2[0-3]):(00|30)$/;

export interface ShiftTimes {
  date: Day;
  /** Included in the shift. */
  start: string;
  /** Not included, so the next shift can start at this time. */
  end: string;
}

export interface ShiftProblem {
  field: 'date' | 'end_time';
  code: FieldErrorCode;
}

/** Everything wrong with a shift someone wants to add; an empty list when it may be added. Today is allowed. */
export function shiftProblems({ date, start, end }: ShiftTimes, today: Day): ShiftProblem[] {
  const problems: ShiftProblem[] = [];
  if (date < today) problems.push({ field: 'date', code: 'IN_THE_PAST' });
  if (end <= start) problems.push({ field: 'end_time', code: 'BEFORE_START' });
  return problems;
}

/** Why a day cannot start a roster week, or null when it can. */
export function weekProblem(week: Day): FieldErrorCode | null {
  if (week < '2000-01-01' || week > '2100-12-31') return 'OUT_OF_RANGE';
  return weekday(week) === 0 ? null : 'NOT_A_SUNDAY';
}
