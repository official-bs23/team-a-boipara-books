import * as fc from 'fast-check';
import { addDays, Day } from '../../src/common/clock';
import { Role, ROLES } from '../../src/common/context';
import { countWorkingDays } from '../../src/common/working-days';
import { LEAVE_STATUSES, LeaveStatus } from '../../src/database/schema';
import {
  approvalProblem,
  approvedDays,
  cancelProblem,
  firstApproverRole,
  checkRequest,
  daysTaken,
  LeaveUse,
  mayDecide,
  pendingDays,
  remainingDays,
} from '../../src/leave/leave.rules';

/** Tuesday. */
const TODAY = '2026-12-22';
const use = (status: LeaveUse['status'], days: number, taken: number | null = null): LeaveUse => ({
  status,
  days,
  daysTaken: taken,
});
const ask = (startOn: Day, endOn: Day, remaining = 20) => checkRequest({ startOn, endOn }, TODAY, remaining);

describe('the leave balance', () => {
  it('takes approved and pending days off the yearly days', () => {
    const requests = [use('approved', 3), use('approved', 2), use('pending', 4)];
    expect([approvedDays(requests), pendingDays(requests), remainingDays(20, requests)]).toEqual([5, 4, 11]);
    expect(remainingDays(20, [])).toBe(20);
  });

  it('takes nothing off for refused leave, and only the days taken for cancelled leave', () => {
    expect(remainingDays(20, [use('refused', 5), use('cancelled', 5, 0)])).toBe(20);
    expect(remainingDays(20, [use('cancelled', 5, 2)])).toBe(18);
  });
});

describe('checking a leave request', () => {
  it('accepts leave from today, up to the whole balance and up to 31 December', () => {
    expect(ask(TODAY, TODAY)).toEqual({ ok: true });
    expect(ask('2026-12-27', '2026-12-31', 5)).toEqual({ ok: true });
  });

  it('counts working days only against the balance', () => {
    expect(ask('2026-12-24', '2026-12-27', 2)).toEqual({ ok: true });
    expect(ask('2026-12-24', '2026-12-27', 1)).toEqual({ ok: false, code: 'LEAVE_EXCEEDS_BALANCE', field: 'end_on' });
  });

  it('names the field that is wrong', () => {
    expect(ask('2026-12-28', '2026-12-27')).toEqual({ ok: false, code: 'BEFORE_START', field: 'end_on' });
    expect(ask('2026-12-21', '2026-12-23')).toEqual({ ok: false, code: 'IN_THE_PAST', field: 'start_on' });
    expect(ask('2026-12-30', '2027-01-03')).toEqual({ ok: false, code: 'CROSSES_YEAR', field: 'end_on' });
    expect(ask('2026-12-25', '2026-12-26')).toEqual({ ok: false, code: 'NO_WORKING_DAY', field: 'end_on' });
  });
});

describe('deciding a leave request', () => {
  it('lets the manager decide for salespeople and staff, and the owner for everyone', () => {
    const decidedBy = (decider: Role) => ROLES.filter((requester) => mayDecide(decider, requester));
    expect(decidedBy('owner')).toEqual(ROLES);
    expect(decidedBy('manager')).toEqual(['salesperson', 'staff']);
    expect([...decidedBy('salesperson'), ...decidedBy('staff')]).toEqual([]);
  });

  it('approves up to the last day and up to the days left', () => {
    const problem = (endOn: Day, days: number, left: number) => approvalProblem({ endOn, days }, TODAY, left);
    expect(problem(TODAY, 5, 5)).toBeNull();
    expect(problem('2026-12-21', 5, 5)).toBe('LEAVE_ENDED');
    expect(problem(TODAY, 5, 4)).toBe('LEAVE_EXCEEDS_BALANCE');
  });

  it('never refuses at approval what the balance allowed when it was asked for', () => {
    const days = fc.integer({ min: 1, max: 20 });
    fc.assert(
      fc.property(fc.array(days, { maxLength: 4 }), fc.array(days, { maxLength: 4 }), days, (gone, open, asked) => {
        const others = [...gone.map((n) => use('approved', n)), ...open.map((n) => use('pending', n))];
        fc.pre(asked <= remainingDays(40, others));
        const left = 40 - approvedDays([...others, use('pending', asked)]);
        expect(approvalProblem({ endOn: TODAY, days: asked }, TODAY, left)).toBeNull();
      }),
    );
  });
});

describe('cancelling leave', () => {
  const problem = (status: LeaveStatus, endOn: Day) => cancelProblem({ status, endOn }, TODAY);

  it('is allowed for approved leave up to and including its last day', () => {
    expect([problem('approved', '2026-12-31'), problem('approved', TODAY)]).toEqual([null, null]);
    expect(problem('approved', '2026-12-21')).toBe('LEAVE_ENDED');
  });

  it('is always allowed while nobody has decided, and never twice', () => {
    expect(problem('pending', '2026-12-01')).toBeNull();
    expect([problem('refused', TODAY), problem('cancelled', '2026-12-01')]).toEqual(['LEAVE_DECIDED', 'LEAVE_DECIDED']);
  });
});

describe('days taken when leave is cancelled', () => {
  const week = { startOn: '2026-12-20', endOn: '2026-12-24' };

  it('counts the working days before today, and gives today back', () => {
    expect(daysTaken({ ...week, status: 'approved' }, '2026-12-22')).toBe(2);
    expect(daysTaken({ ...week, status: 'approved' }, '2026-12-24')).toBe(4);
  });

  it('is 0 for leave that has not started or was never approved', () => {
    expect(daysTaken({ ...week, status: 'approved' }, '2026-12-20')).toBe(0);
    expect(daysTaken({ ...week, status: 'pending' }, '2026-12-22')).toBe(0);
  });
});

it("sends the manager's request to the owner and everyone else's to the manager", () => {
  expect(firstApproverRole('manager')).toBe('owner');
  expect([firstApproverRole('salesperson'), firstApproverRole('staff')]).toEqual(['manager', 'manager']);
});

describe('leave properties', () => {
  const day = fc.integer({ min: 0, max: 800 }).map((n): Day => addDays('2026-01-01', n));
  const length = fc.integer({ min: 0, max: 60 });
  const requests = fc.array(
    fc.record({
      status: fc.constantFrom(...LEAVE_STATUSES),
      days: fc.integer({ min: 1, max: 20 }),
      daysTaken: fc.constant(null),
    }),
    { maxLength: 8 },
  );

  it('accepted leave starts today or later, stays in one year and fits the balance', () => {
    fc.assert(
      fc.property(day, day, length, fc.integer({ min: 0, max: 40 }), (today, startOn, extra, remaining) => {
        const endOn = addDays(startOn, extra);
        const days = countWorkingDays(startOn, endOn);
        const sameYear = startOn.slice(0, 4) === endOn.slice(0, 4);
        const allowed = startOn >= today && sameYear && days > 0 && days <= remaining;
        return checkRequest({ startOn, endOn }, today, remaining).ok === allowed;
      }),
    );
  });

  it('one more pending request takes exactly its own days off the balance', () => {
    fc.assert(
      fc.property(requests, fc.integer({ min: 1, max: 20 }), (others, days) => {
        return remainingDays(20, [...others, use('pending', days)]) === remainingDays(20, others) - days;
      }),
    );
  });

  it('days taken are never more than the days of the leave, and grow as time passes', () => {
    fc.assert(
      fc.property(day, length, day, (startOn, extra, today) => {
        const leave = { startOn, endOn: addDays(startOn, extra), status: 'approved' as const };
        const taken = daysTaken(leave, today);
        return (
          taken >= 0 &&
          taken <= countWorkingDays(leave.startOn, leave.endOn) &&
          daysTaken(leave, addDays(today, 1)) >= taken
        );
      }),
    );
  });
});
