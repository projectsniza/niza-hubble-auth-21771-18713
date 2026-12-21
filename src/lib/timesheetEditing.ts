import { format } from 'date-fns';

/**
 * The payroll month ("YYYY-MM-21" it starts on) that the database locks a weekly sheet with
 * (is_timesheet_month_locked): the month holding the week's Sunday when that Sunday is on or after the 21st,
 * otherwise the period that started on the 21st of the month before.
 */
export function lockMonthOfWeek(weekStart: string): string {
  const [y, m, d] = weekStart.split('-').map(Number);
  const sunday = new Date(y, m - 1, d + 6);
  const month = sunday.getDate() >= 21
    ? new Date(sunday.getFullYear(), sunday.getMonth(), 21)
    : new Date(sunday.getFullYear(), sunday.getMonth() - 1, 21);
  return format(month, 'yyyy-MM-dd');
}

export const EDITOR_FIELDS = ['shift_start_time', 'shift_end_time', 'break_duration_minutes', 'actual_hours', 'holiday_hours', 'sick_hours', 'adjustment_hours', 'entry_type', 'notes'] as const;

type EditorFields = Partial<Record<(typeof EDITOR_FIELDS)[number], unknown>>;

/**
 * What the edit panel can change on one day, written the same way whether it came from the database
 * ("09:00:00", "8.50") or from the panel ("09:00", 8.5), so an unchanged day compares equal.
 */
export function editorSignature(e: EditorFields | null | undefined): string {
  return JSON.stringify([
    String(e?.shift_start_time || '').slice(0, 5),
    String(e?.shift_end_time || '').slice(0, 5),
    Number(e?.break_duration_minutes) || 0,
    Number(e?.actual_hours) || 0,
    Number(e?.holiday_hours) || 0,
    Number(e?.sick_hours) || 0,
    Number(e?.adjustment_hours) || 0,
    e?.entry_type || '',
    e?.notes || '',
  ]);
}
