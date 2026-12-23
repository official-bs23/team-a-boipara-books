import * as fc from 'fast-check';
import { LOST_REASONS } from '../../src/database/schema';
import { addUp, buildReport, EnquiryGroup, ReportPerson } from '../../src/reports/report.rules';

const person = (id: string, over: Partial<ReportPerson> = {}): ReportPerson => ({
  id,
  name: id,
  role: 'salesperson',
  active: true,
  ...over,
});

describe('monthly report rules', () => {
  const people = [
    person('rahim'),
    person('tanvir'),
    person('left', { active: false }),
    person('left-with-win', { active: false }),
    person('manager', { role: 'manager' }),
  ];

  it('gives a row to active salespeople and to anyone else with numbers', () => {
    const won: EnquiryGroup = { ownerId: 'left-with-win', outcome: 'won', lostReason: null, count: 1, value: 500 };
    const { rows } = buildReport(people, [won]);
    expect(rows.map((row) => row.employee.id)).toEqual(['rahim', 'tanvir', 'left-with-win']);
  });

  it('counts the value of won enquiries only', () => {
    expect(
      addUp([
        { ownerId: 'rahim', outcome: 'won', lostReason: null, count: 2, value: 150_000 },
        { ownerId: 'rahim', outcome: 'lost', lostReason: 'price', count: 1, value: 9_000 },
        { ownerId: 'rahim', outcome: 'open', lostReason: null, count: 3, value: 70_000 },
      ]),
    ).toEqual({ won_count: 2, won_value: 150_000, lost_count: 1, lost_by_reason: { price: 1 }, open_count: 3 });
  });

  it('rows and unowned always add up to the team', () => {
    const group = fc
      .record({
        ownerId: fc.constantFrom(null, ...people.map(({ id }) => id)),
        outcome: fc.constantFrom('won' as const, 'lost' as const, 'open' as const),
        reason: fc.constantFrom(...LOST_REASONS),
        count: fc.integer({ min: 1, max: 50 }),
        value: fc.integer({ min: 0, max: 999_999_999 }),
      })
      .map(({ reason, ...rest }): EnquiryGroup => ({ ...rest, lostReason: rest.outcome === 'lost' ? reason : null }));
    fc.assert(
      fc.property(fc.array(group, { maxLength: 30 }), (groups) => {
        const { rows, unowned, team } = buildReport(people, groups);
        const parts = [...rows, unowned];
        for (const key of ['won_count', 'won_value', 'lost_count', 'open_count'] as const) {
          expect(parts.reduce((total, part) => total + part[key], 0)).toBe(team[key]);
        }
        for (const reason of LOST_REASONS) {
          expect(parts.reduce((total, part) => total + (part.lost_by_reason[reason] ?? 0), 0)).toBe(
            team.lost_by_reason[reason] ?? 0,
          );
        }
      }),
    );
  });
});
