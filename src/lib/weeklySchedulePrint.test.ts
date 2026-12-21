// @ts-expect-error Bun supplies this module when focused tests are run.
import { expect, test } from 'bun:test';
import { buildWeeklyScheduleHtml, scheduleDayText } from './weeklySchedulePrint';

test('day text', () => {
  const d = { entry_date: '2026-12-21' };
  expect(scheduleDayText(undefined)).toBe('');
  expect(scheduleDayText(d)).toBe('');
  expect(scheduleDayText({ ...d, shift_start_time: '09:00:00', shift_end_time: '17:30:00' })).toBe('9:00 AM - 5:30 PM');
  expect(scheduleDayText({ ...d, shift_start_time: '22:00:00', shift_end_time: '00:00:00' })).toBe('10:00 PM - 12:00 AM');
  expect(scheduleDayText({ ...d, shift_start_time: '09:00:00' })).toBe('9:00 AM - ?');
  expect(scheduleDayText({ ...d, holiday_hours: 8 })).toBe('Holiday');
  expect(scheduleDayText({ ...d, sick_hours: 8 })).toBe('Absent');
});

test('names are escaped and hours can be left off', () => {
  const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${21 + i}`, weekday: `D${i}`, label: `${21 + i} Dec` }));
  const rows = [{ name: '<b>Ann</b>', hours: 8, entries: [{ entry_date: '2026-12-22', shift_start_time: '09:00', shift_end_time: '17:00' }] }];
  const html = buildWeeklyScheduleHtml({ branchName: 'A & B', days, rows, showHours: true, printedOn: 'today' });
  expect(html).toContain('&lt;b&gt;Ann&lt;/b&gt;');
  expect(html).toContain('A &amp; B');
  expect(html).toContain('9:00 AM<br>5:00 PM');
  expect(html).toContain('<td class="hours">');
  expect(buildWeeklyScheduleHtml({ branchName: 'A', days, rows, showHours: false, printedOn: '' })).not.toContain('<td class="hours">');
});
