import * as fc from 'fast-check';
import { LEAVE_STATUSES } from '../../src/database/schema';
import { approvedDays, LeaveUse, pendingDays, remainingDays } from '../../src/leave/leave.rules';

const use = (status: LeaveUse['status'], days: number, taken: number | null = null): LeaveUse => ({
  status,
  days,
  daysTaken: taken,
});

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

describe('leave properties', () => {
  const requests = fc.array(
    fc.record({
      status: fc.constantFrom(...LEAVE_STATUSES),
      days: fc.integer({ min: 1, max: 20 }),
      daysTaken: fc.constant(null),
    }),
    { maxLength: 8 },
  );

  it('one more pending request takes exactly its own days off the balance', () => {
    fc.assert(
      fc.property(requests, fc.integer({ min: 1, max: 20 }), (others, days) => {
        return remainingDays(20, [...others, use('pending', days)]) === remainingDays(20, others) - days;
      }),
    );
  });
});
