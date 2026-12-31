// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { holidayClause, holidaySummary } from './contractHoliday';

describe('holiday entitlement on contracts', () => {
  test('contracts saved before the unit existed read as before', () => {
    expect(holidayClause('28')).toBe("28 days' paid holiday");
    expect(holidayClause('')).toBe("……………………… days' paid holiday");
    expect(holidaySummary('28')).toBe('28 days per year');
  });
  test('words can be per year, without "days"', () => {
    expect(holidayClause('BASIC', 'year')).toBe('BASIC paid holiday');
    expect(holidaySummary('BASIC', 'year')).toBe('BASIC per year');
  });
  test('a number is always days', () => {
    expect(holidayClause('28', 'year')).toBe("28 days' paid holiday");
    expect(holidaySummary('5.5', 'year')).toBe('5.5 days per year');
  });
});
