// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { addWeeks, format, startOfWeek } from 'date-fns';
import { formatHours } from './formatHours';

describe('formatHours', () => {
  test('keeps quarter hours instead of rounding them', () => {
    expect(formatHours(42.25)).toBe('42.25');
    expect(formatHours(23.75)).toBe('23.75');
  });
  test('whole and half hours keep one decimal', () => {
    expect(formatHours(40)).toBe('40.0');
    expect(formatHours(35.5)).toBe('35.5');
    expect(formatHours(0)).toBe('0.0');
    expect(formatHours(null)).toBe('0.0');
  });
});

describe('payroll weeks across the October clock change', () => {
  test('stepping by calendar week stays on Mondays', () => {
    let cursor = startOfWeek(new Date(2026, 9, 21), { weekStartsOn: 1 });
    const mondays: string[] = [];
    for (let i = 0; i < 5; i++) { mondays.push(format(cursor, 'yyyy-MM-dd EEE')); cursor = addWeeks(cursor, 1); }
    expect(mondays).toEqual(['2026-10-19 Mon', '2026-10-26 Mon', '2026-11-02 Mon', '2026-11-09 Mon', '2026-11-16 Mon']);
  });
});
