/**
 * Uniform GBP currency formatter (FR-B1, ADR-0004 item 5).
 * Uses fixed 'en-GB' digit grouping and £ symbol across all UI locales.
 */
export function formatGBP(amount: number): string {
  return `£${amount.toLocaleString('en-GB')}`;
}
