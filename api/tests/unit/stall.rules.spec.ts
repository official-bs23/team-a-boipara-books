import * as fc from 'fast-check';
import { Candidate } from '../../src/reassignment/colleague.rules';
import { pickStallOwner } from '../../src/roster/stall.rules';

const CAP = 15;
const person = (id: string, changes: Partial<Candidate> = {}): Candidate => ({
  id,
  trainedForSchools: false,
  checkedInAt: new Date('2026-12-27T10:00:00+06:00'),
  openCount: 0,
  ...changes,
});

describe('choosing who at the stall takes an enquiry', () => {
  it('takes the fewest open orders, then the earliest check-in, then the lowest id', () => {
    const early = new Date('2026-12-27T09:00:00+06:00');
    expect(pickStallOwner([person('a', { openCount: 4 }), person('b', { openCount: 2 })], 'person', CAP)).toBe('b');
    expect(pickStallOwner([person('a'), person('b', { checkedInAt: early })], 'person', CAP)).toBe('b');
    expect(pickStallOwner([person('b'), person('a')], 'person', CAP)).toBe('a');
  });

  it("gives a school's enquiry only to a trained person", () => {
    const people = [person('a'), person('b', { trainedForSchools: true, openCount: 9 })];
    expect(pickStallOwner(people, 'school', CAP)).toBe('b');
    expect(pickStallOwner([person('a')], 'school', CAP)).toBeNull();
  });

  it('lets the enquiry wait when nobody is at the stall', () => {
    expect(pickStallOwner([], 'person', CAP)).toBeNull();
  });

  it('chooses someone exactly when someone is below the cap, and never anyone at it', () => {
    const counts = fc.array(fc.integer({ min: 0, max: 20 }), { maxLength: 6 });
    fc.assert(
      fc.property(counts, fc.integer({ min: 1, max: 20 }), (openCounts, cap) => {
        const people = openCounts.map((openCount, n) => person(`p${n}`, { openCount }));
        const chosen = people.find(({ id }) => id === pickStallOwner(people, 'person', cap));
        const fewest = Math.min(...openCounts);
        expect(chosen?.openCount).toBe(fewest < cap ? fewest : undefined);
      }),
    );
  });
});
