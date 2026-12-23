import { CustomerType } from '../database/schema';
import { Candidate, pickColleague } from '../reassignment/colleague.rules';

/**
 * Who at the stall takes a book fair enquiry, or null when it must wait. The turn is the same as for a moved
 * order, but the manager never steps in: with everyone at the cap, the enquiry waits.
 */
export function pickStallOwner(atStall: Candidate[], customerType: CustomerType, cap: number): string | null {
  const choice = pickColleague(atStall, customerType, cap, null);
  return choice.kind === 'wait' ? null : choice.id;
}
