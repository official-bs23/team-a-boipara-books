import { addDays, Day } from '../common/clock';
import { Role } from '../common/context';
import { ErrorCode, FieldErrorCode } from '../common/messages';
import { countWorkingDays } from '../common/working-days';
import { LeaveStatus } from '../database/schema';

/** The part of a leave request that the balance needs. */
export interface LeaveUse {
  status: LeaveStatus;
  /** Working days asked for. */
  days: number;
  /** Working days used before the leave was cancelled; null when it was not cancelled. */
  daysTaken: number | null;
}

export interface LeaveDates {
  startOn: Day;
  endOn: Day;
}

export type RequestCheck = { ok: true } | { ok: false; code: FieldErrorCode; field: 'start_on' | 'end_on' };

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

/** Whether these dates may be asked for. `remaining` is the balance of the year in which the leave starts. */
export function checkRequest({ startOn, endOn }: LeaveDates, today: Day, remaining: number): RequestCheck {
  if (endOn < startOn) return { ok: false, code: 'BEFORE_START', field: 'end_on' };
  if (startOn < today) return { ok: false, code: 'IN_THE_PAST', field: 'start_on' };
  if (yearOf(startOn) !== yearOf(endOn)) return { ok: false, code: 'CROSSES_YEAR', field: 'end_on' };
  const days = countWorkingDays(startOn, endOn);
  if (days === 0) return { ok: false, code: 'NO_WORKING_DAY', field: 'end_on' };
  if (days > remaining) return { ok: false, code: 'LEAVE_EXCEEDS_BALANCE', field: 'end_on' };
  return { ok: true };
}

/** Whether this role may approve or refuse the requester's leave. Nobody decides their own; the caller checks that. */
export function mayDecide(decider: Role, requester: Role): boolean {
  if (decider === 'owner') return true;
  return decider === 'manager' && (requester === 'salesperson' || requester === 'staff');
}

/**
 * Why pending leave cannot be approved today, or null when it can. `left` is the yearly days minus the approved
 * ones only, because the request itself is among the pending ones.
 */
export function approvalProblem(leave: { endOn: Day; days: number }, today: Day, left: number): ErrorCode | null {
  if (leave.endOn < today) return 'LEAVE_ENDED';
  return leave.days > left ? 'LEAVE_EXCEEDS_BALANCE' : null;
}

/** Why leave cannot be cancelled today, or null when it can. Leave nobody approved can be cancelled at any time. */
export function cancelProblem(leave: { status: LeaveStatus; endOn: Day }, today: Day): ErrorCode | null {
  if (leave.status === 'pending') return null;
  if (leave.status !== 'approved') return 'LEAVE_DECIDED';
  return leave.endOn < today ? 'LEAVE_ENDED' : null;
}

/** Working days already used when leave is cancelled today. Only approved leave uses days; today is given back. */
export function daysTaken({ status, startOn, endOn }: LeaveDates & { status: LeaveStatus }, today: Day): number {
  if (status !== 'approved') return 0;
  const yesterday = addDays(today, -1);
  return countWorkingDays(startOn, endOn < yesterday ? endOn : yesterday);
}

/** Who is told of a new request: the owner for the manager's leave, the manager for everyone else's. */
export function firstApproverRole(requester: Role): Role {
  return requester === 'manager' ? 'owner' : 'manager';
}

export function yearOf(day: Day): number {
  return Number(day.slice(0, 4));
}
