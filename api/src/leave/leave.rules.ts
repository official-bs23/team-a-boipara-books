import { LeaveStatus } from '../database/schema';

/** The part of a leave request that the balance needs. */
export interface LeaveUse {
  status: LeaveStatus;
  /** Working days asked for. */
  days: number;
  /** Working days used before the leave was cancelled; null when it was not cancelled. */
  daysTaken: number | null;
}

const total = (numbers: number[]): number => numbers.reduce((sum, number) => sum + number, 0);

/** Days used for good: approved leave, and the days taken of leave that was cancelled part way. */
export function approvedDays(requests: LeaveUse[]): number {
  return total(requests.map(({ status, days, daysTaken }) => (status === 'approved' ? days : (daysTaken ?? 0))));
}

/** Days asked for that nobody has decided yet. */
export function pendingDays(requests: LeaveUse[]): number {
  return total(requests.filter(({ status }) => status === 'pending').map(({ days }) => days));
}

/** What is left of one year. Pass only the requests of that year. Refused leave uses nothing. */
export function remainingDays(entitled: number, requests: LeaveUse[]): number {
  return entitled - approvedDays(requests) - pendingDays(requests);
}
