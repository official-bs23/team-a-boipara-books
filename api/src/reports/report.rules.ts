import { Role } from '../common/context';
import { LostReason } from '../database/schema';

/** Enquiries of one owner that ended the month the same way; a null owner means they had none. */
export interface EnquiryGroup {
  ownerId: string | null;
  outcome: 'won' | 'lost' | 'open';
  lostReason: LostReason | null;
  count: number;
  /** Whole taka. */
  value: number;
}

export interface ReportPerson {
  id: string;
  name: string;
  role: Role;
  active: boolean;
}

export interface ReportNumbers {
  won_count: number;
  won_value: number;
  lost_count: number;
  lost_by_reason: Partial<Record<LostReason, number>>;
  open_count: number;
}

export interface ReportRow extends ReportNumbers {
  employee: { id: string; name: string; role: Role };
}

export interface Report {
  rows: ReportRow[];
  unowned: ReportNumbers;
  team: ReportNumbers;
}

/** Adds up groups; every enquiry is counted once, as won, lost or open. */
export function addUp(groups: EnquiryGroup[]): ReportNumbers {
  const sum: ReportNumbers = { won_count: 0, won_value: 0, lost_count: 0, lost_by_reason: {}, open_count: 0 };
  for (const { outcome, lostReason, count, value } of groups) {
    if (outcome === 'open') sum.open_count += count;
    if (outcome === 'won') {
      sum.won_count += count;
      sum.won_value += value;
    }
    if (outcome === 'lost') {
      sum.lost_count += count;
      if (lostReason) sum.lost_by_reason[lostReason] = (sum.lost_by_reason[lostReason] ?? 0) + count;
    }
  }
  return sum;
}

/**
 * One row for every active salesperson, and for anyone else who had enquiries that month: the manager, or
 * someone who has left. People come in the order given. All rows and `unowned` add up to `team`.
 */
export function buildReport(people: ReportPerson[], groups: EnquiryGroup[]): Report {
  const ownedBy = (id: string | null) => groups.filter(({ ownerId }) => ownerId === id);
  const hasRow = ({ id, role, active }: ReportPerson) => (role === 'salesperson' && active) || ownedBy(id).length > 0;
  return {
    rows: people.filter(hasRow).map(({ id, name, role }) => ({ employee: { id, name, role }, ...addUp(ownedBy(id)) })),
    unowned: addUp(ownedBy(null)),
    team: addUp(groups),
  };
}
