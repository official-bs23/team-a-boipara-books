import * as fc from 'fast-check';
import { Candidate, isEligible, pickColleague } from '../../src/reassignment/colleague.rules';

const at = (time: string) => new Date(`2026-12-22T${time}:00+06:00`);
const person = (id: string, openCount: number, options: { time?: string; trained?: boolean } = {}): Candidate => ({
  id,
  openCount,
  checkedInAt: at(options.time ?? '09:00'),
  trainedForSchools: options.trained ?? false,
});

describe('choosing a colleague for an order', () => {
  it('picks the person with the fewest open orders', () => {
    expect(pickColleague([person('a', 4), person('b', 3)], 'shop', 15, 'm')).toEqual({ kind: 'colleague', id: 'b' });
  });

  it('breaks a tie by the earliest check-in, then by the lowest id', () => {
    const early = person('b', 2, { time: '08:55' });
    expect(pickColleague([person('a', 2), early], 'person', 15, null)).toEqual({ kind: 'colleague', id: 'b' });
    expect(pickColleague([person('b', 2), person('a', 2)], 'person', 15, null)).toMatchObject({ id: 'a' });
    expect(pickColleague([person('a', 2), person('b', 2)], 'person', 15, null)).toMatchObject({ id: 'a' });
  });

  it('gives a school order only to someone trained for schools', () => {
    const busyButTrained = person('b', 9, { trained: true });
    expect(pickColleague([person('a', 0), busyButTrained], 'school', 15, 'm')).toMatchObject({ id: 'b' });
    expect(pickColleague([person('a', 0)], 'school', 15, 'm')).toEqual({ kind: 'wait' });
  });

  it('gives the order to the manager only when everyone eligible is at the cap', () => {
    expect(pickColleague([person('a', 15), person('b', 16)], 'shop', 15, 'm')).toEqual({ kind: 'manager', id: 'm' });
    expect(pickColleague([person('a', 15)], 'shop', 15, null)).toEqual({ kind: 'wait' });
    expect(pickColleague([], 'shop', 15, 'm')).toEqual({ kind: 'wait' });
  });
});

describe('colleague choice properties', () => {
  const candidates = fc.uniqueArray(
    fc.record({
      id: fc.uuid(),
      trainedForSchools: fc.boolean(),
      checkedInAt: fc.integer({ min: 0, max: 600 }).map((minute) => new Date(at('08:00').getTime() + minute * 60_000)),
      openCount: fc.integer({ min: 0, max: 20 }),
    }),
    { selector: ({ id }) => id, maxLength: 8 },
  );
  const type = fc.constantFrom('school' as const, 'shop' as const, 'person' as const);
  const cap = fc.integer({ min: 1, max: 20 });

  it('the chosen colleague is eligible, below the cap, and nobody eligible has fewer orders', () => {
    fc.assert(
      fc.property(candidates, type, cap, (people, customerType, limit) => {
        const choice = pickColleague(people, customerType, limit, 'manager');
        const eligible = people.filter((one) => isEligible(one, customerType));
        if (choice.kind === 'wait') return eligible.length === 0;
        if (choice.kind === 'manager') return eligible.length > 0 && eligible.every((one) => one.openCount >= limit);
        const chosen = eligible.find(({ id }) => id === choice.id);
        return !!chosen && chosen.openCount < limit && eligible.every((one) => one.openCount >= chosen.openCount);
      }),
    );
  });

  it('the order of the list does not change the choice', () => {
    fc.assert(
      fc.property(candidates, type, cap, (people, customerType, limit) => {
        const reversed = [...people].reverse();
        expect(pickColleague(reversed, customerType, limit, 'm')).toEqual(
          pickColleague(people, customerType, limit, 'm'),
        );
      }),
    );
  });
});
