import { addDays, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { employeeHasLeft, type LeaverFields } from '@/lib/employeeLeft';
import { fetchAllPages } from '@/lib/supabasePagination';

export interface BirthdayEmployee extends LeaverFields {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  organization_id: string | null;
  branch_id: string | null;
  branch?: { name: string } | null;
}

export interface StaffBirthday {
  id: string;
  name: string;
  /** The next birthday (today counts), YYYY-MM-DD. The year of birth is never shown. */
  date: string;
  organization_id: string | null;
  branch_id: string | null;
  branchName: string | null;
}

/** The next time this birthday comes round, today included. 29 February is kept on 1 March in other years. */
export function nextBirthday(dateOfBirth: string, today: string): string | null {
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(dateOfBirth);
  if (!match) return null;
  const inYear = (year: number) => format(new Date(year, Number(match[1]) - 1, Number(match[2])), 'yyyy-MM-dd');
  const year = Number(today.slice(0, 4));
  const thisYear = inYear(year);
  return thisYear >= today ? thisYear : inYear(year + 1);
}

/** Current staff only, soonest birthday first, plus the names of those with no date of birth saved. */
export function listBirthdays(employees: BirthdayEmployee[], leftIds: Set<string>, today: string) {
  const birthdays: StaffBirthday[] = [];
  const missing: string[] = [];
  for (const e of employees) {
    if (employeeHasLeft(e, leftIds, today)) continue;
    const name = `${e.first_name || ''} ${e.last_name || ''}`.trim();
    const date = e.date_of_birth ? nextBirthday(e.date_of_birth, today) : null;
    if (!date) { missing.push(name); continue; }
    birthdays.push({
      id: e.id, name, date, organization_id: e.organization_id, branch_id: e.branch_id, branchName: e.branch?.name ?? null,
    });
  }
  birthdays.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  return { birthdays, missing: missing.sort() };
}

/** Birthdays of the staff this login may already see; the database decides who that is. */
export async function fetchBirthdays(today: string) {
  const [employees, left] = await Promise.all([
    fetchAllPages<BirthdayEmployee>((from, to) => supabase
      .from('employees')
      .select('id, first_name, last_name, date_of_birth, organization_id, branch_id, status, deactivation_reason, leaving_date, branch:branches(name)')
      .order('id').range(from, to)),
    fetchAllPages<{ employee_id: string }>((from, to) => supabase
      .from('employee_separations').select('employee_id').order('id').range(from, to)),
  ]);
  return listBirthdays(employees, new Set(left.map(l => l.employee_id)), today);
}

export const isWithinDays = (date: string, today: string, days: number) =>
  date <= format(addDays(new Date(`${today}T00:00:00`), days), 'yyyy-MM-dd');
