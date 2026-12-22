import { CustomerType } from '../database/schema';

/** A salesperson who is in the shop now and could take an order. */
export interface Candidate {
  id: string;
  trainedForSchools: boolean;
  checkedInAt: Date;
  openCount: number;
}

export type Choice = { kind: 'colleague' | 'manager'; id: string } | { kind: 'wait' };

/** A school's order goes only to someone trained for school accounts. */
export function isEligible(candidate: Pick<Candidate, 'trainedForSchools'>, customerType: CustomerType): boolean {
  return customerType !== 'school' || candidate.trainedForSchools;
}

/** Fewest open orders first, then the earliest check-in, then the lowest id. */
export function byTurn(a: Candidate, b: Candidate): number {
  return (
    a.openCount - b.openCount ||
    a.checkedInAt.getTime() - b.checkedInAt.getTime() ||
    (a.id < b.id ? -1 : Number(a.id > b.id))
  );
}

/**
 * Who takes an order that needs a new owner. When everyone eligible is at the cap, the manager takes it.
 * It waits when nobody eligible is at work, or when the manager is away too (`managerId` is null).
 */
export function pickColleague(
  candidates: Candidate[],
  customerType: CustomerType,
  cap: number,
  managerId: string | null,
): Choice {
  const eligible = candidates.filter((candidate) => isEligible(candidate, customerType));
  const [first] = eligible.filter((candidate) => candidate.openCount < cap).sort(byTurn);
  if (first) return { kind: 'colleague', id: first.id };
  if (eligible.length > 0 && managerId) return { kind: 'manager', id: managerId };
  return { kind: 'wait' };
}
