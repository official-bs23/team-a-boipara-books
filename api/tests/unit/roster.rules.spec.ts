import * as fc from 'fast-check';
import { addDays } from '../../src/common/clock';
import { HALF_HOUR, shiftProblems, weekProblem } from '../../src/roster/roster.rules';

/** Tuesday. */
const TODAY = '2026-12-22';
const PAST = { field: 'date', code: 'IN_THE_PAST' };
const BACKWARDS = { field: 'end_time', code: 'BEFORE_START' };
const problems = (date: string, start: string, end: string) => shiftProblems({ date, start, end }, TODAY);

describe('checking a shift', () => {
  it('accepts a shift from today on that ends after it starts', () => {
    expect(problems(TODAY, '00:00', '00:30')).toEqual([]);
    expect(problems('2026-12-27', '10:00', '14:00')).toEqual([]);
  });

  it('names every field that is wrong', () => {
    expect(problems('2026-12-21', '10:00', '14:00')).toEqual([PAST]);
    expect(problems(TODAY, '14:00', '10:00')).toEqual([BACKWARDS]);
    expect(problems(TODAY, '10:00', '10:00')).toEqual([BACKWARDS]);
    expect(problems('2026-12-21', '14:00', '10:00')).toEqual([PAST, BACKWARDS]);
  });

  it('takes only the 48 half hours of a day as a time', () => {
    const minutes = fc.integer({ min: 0, max: 24 * 60 - 1 });
    fc.assert(
      fc.property(minutes, (minute) => {
        const time = [Math.floor(minute / 60), minute % 60].map((part) => String(part).padStart(2, '0')).join(':');
        expect(HALF_HOUR.test(time)).toBe(minute % 30 === 0);
      }),
    );
    expect(['24:00', '9:00', '10:00:00', ' 10:00', '10:00\n'].filter((time) => HALF_HOUR.test(time))).toEqual([]);
  });
});

describe('the start of a roster week', () => {
  it('is a Sunday, and only one of any seven days in a row', () => {
    expect(weekProblem('2026-12-27')).toBeNull();
    expect(weekProblem('2026-12-28')).toBe('NOT_A_SUNDAY');
    fc.assert(
      fc.property(fc.integer({ min: -5_000, max: 5_000 }), (offset) => {
        const week = Array.from({ length: 7 }, (_, day) => weekProblem(addDays(TODAY, offset + day)));
        expect(week.filter((problem) => problem === null)).toHaveLength(1);
      }),
    );
  });

  it('is in a year the database can hold', () => {
    expect(['0000-01-02', '9999-12-26'].map(weekProblem)).toEqual(['OUT_OF_RANGE', 'OUT_OF_RANGE']);
  });
});
