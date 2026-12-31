export type HolidayUnit = 'days' | 'year';

export const HOLIDAY_UNITS: { value: HolidayUnit; label: string }[] = [
  { value: 'days', label: 'days/year' },
  { value: 'year', label: '/year' },
];

/** A bare number always means days ("28 paid holiday" would say nothing); older contracts have no unit saved. */
const inDays = (amount: string, unit?: string | null) => unit !== 'year' || /^\d+([.,]\d+)?$/.test(amount);

/** Short form for lists: "28 days per year", "Basic per year". */
export function holidaySummary(amount: unknown, unit?: string | null): string {
  const value = String(amount ?? '').trim();
  if (!value) return 'Not specified';
  return inDays(value, unit) ? `${value} days per year` : `${value} per year`;
}

/** The words that follow "You will be entitled to" in clause 6.1. */
export function holidayClause(amount: unknown, unit?: string | null): string {
  const value = String(amount ?? '').trim();
  return inDays(value, unit) ? `${value || '………………………'} days' paid holiday` : `${value} paid holiday`;
}
