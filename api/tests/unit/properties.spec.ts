import * as fc from 'fast-check';
import { addDays, Day, dhakaDay, dhakaInstant } from '../../src/common/clock';
import { formatTaka, MAX_TAKA } from '../../src/common/money';
import {
  countWorkingDays,
  isWorkingDay,
  lateSince,
  nextWorkingDay,
  workingDaysLate,
} from '../../src/common/working-days';

const day = fc.integer({ min: 0, max: 20_000 }).map((n): Day => addDays('2000-01-01', n));
const length = fc.integer({ min: 0, max: 400 });

describe('working day properties', () => {
  it('any seven days in a row have five working days', () => {
    fc.assert(fc.property(day, (start) => countWorkingDays(start, addDays(start, 6)) === 5));
  });

  it('counting a range is the sum of its two parts', () => {
    fc.assert(
      fc.property(day, length, length, (start, a, b) => {
        const middle = addDays(start, a);
        const end = addDays(middle, b + 1);
        return (
          countWorkingDays(start, end) === countWorkingDays(start, middle) + countWorkingDays(addDays(middle, 1), end)
        );
      }),
    );
  });

  it('the next working day is a working day, later, and at most three days away', () => {
    fc.assert(
      fc.property(day, (from) => {
        const next = nextWorkingDay(from);
        return isWorkingDay(next) && next > from && next <= addDays(from, 3);
      }),
    );
  });

  it('a follow-up due on the next working day is one working day late on that day', () => {
    fc.assert(fc.property(day, (due) => workingDaysLate(due, nextWorkingDay(due)) === 1));
  });

  it('a due date counts as late up to one day and never after it', () => {
    fc.assert(
      fc.property(day, fc.integer({ min: 1, max: 5 }), length, (today, days, distance) => {
        const last = lateSince(today, days);
        const isLate = (due: Day) => workingDaysLate(due, today) >= days;
        return isLate(last) && !isLate(addDays(last, 1)) && isLate(addDays(last, -distance));
      }),
    );
  });
});

describe('time and money properties', () => {
  it('every minute of a Dhaka day belongs to that day', () => {
    fc.assert(
      fc.property(day, fc.integer({ min: 0, max: 1439 }), (date, minute) => {
        return dhakaDay(new Date(dhakaInstant(date).getTime() + minute * 60_000)) === date;
      }),
    );
  });

  it('formatted taka reads back as the same amount', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: MAX_TAKA }), (amount) => {
        return Number(formatTaka(amount).replace(/[৳ ,]/g, '')) === amount;
      }),
    );
  });
});
