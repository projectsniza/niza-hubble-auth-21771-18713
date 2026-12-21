// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, it } from 'bun:test';
import { editorSignature, lockMonthOfWeek } from './timesheetEditing';

describe('lockMonthOfWeek', () => {
  it('uses the month of the Sunday when it is on or after the 21st', () => {
    expect(lockMonthOfWeek('2026-12-21')).toBe('2026-12-21'); // Sunday 27 Dec
    expect(lockMonthOfWeek('2026-12-15')).toBe('2026-12-21'); // Sunday 21 Dec
  });
  it('uses the period before when the Sunday is before the 21st', () => {
    expect(lockMonthOfWeek('2026-12-14')).toBe('2026-11-21'); // Sunday 20 Dec
    expect(lockMonthOfWeek('2027-01-12')).toBe('2026-12-21'); // Sunday 18 Jan
  });
  it('crosses the year end', () => {
    expect(lockMonthOfWeek('2027-01-05')).toBe('2026-12-21'); // Sunday 11 Jan
    expect(lockMonthOfWeek('2026-12-28')).toBe('2026-12-21'); // Sunday 3 Jan
  });
});

describe('editorSignature', () => {
  it('treats database and panel spellings of the same day as equal', () => {
    const fromDb = { shift_start_time: '09:00:00', shift_end_time: '17:30:00', actual_hours: '8.50', break_duration_minutes: 0, holiday_hours: null, notes: null };
    const fromPanel = { shift_start_time: '09:00', shift_end_time: '17:30', actual_hours: 8.5, break_duration_minutes: 0, holiday_hours: 0, notes: '' };
    expect(editorSignature(fromDb)).toBe(editorSignature(fromPanel));
  });
  it('notices a changed time or hours', () => {
    const base = { shift_start_time: '09:00', shift_end_time: '17:00', actual_hours: 8 };
    expect(editorSignature({ ...base, shift_end_time: '18:00' })).not.toBe(editorSignature(base));
    expect(editorSignature({ ...base, holiday_hours: 4 })).not.toBe(editorSignature(base));
  });
});
