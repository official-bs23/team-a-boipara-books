/** The largest amount the API accepts, in whole taka: ৳ 99,99,99,999. */
export const MAX_TAKA = 999_999_999;

const grouping = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 120000 becomes "৳ 1,20,000". Amounts are whole taka everywhere. */
export function formatTaka(amount: number): string {
  return `৳ ${grouping.format(amount)}`;
}
