/**
 * Has this employee left? Leaving is recorded in different places depending on the screen used:
 *  - Employee Hub "Deactivate"  → status inactive / terminated, a deactivation reason (Resigned, …) and a leaving date
 *  - Delete (with timesheets)    → status terminated + leaving date
 *  - Scheduling staff list "left" → a row in employee_separations (status may still say active)
 * Any one of them counts. Used to stop document alerts for people who no longer work here.
 */
export interface LeaverFields {
  id?: string | null;
  status?: string | null;
  deactivation_reason?: string | null;
  leaving_date?: string | null;
}

const LEFT_STATUSES = ['inactive', 'terminated', 'deleted', 'resigned', 'dismissed', 'left'];

export function employeeHasLeft(emp: LeaverFields | null | undefined, separatedIds?: Set<string>, today = new Date().toISOString().slice(0, 10)): boolean {
  if (!emp) return false;
  if (emp.status && LEFT_STATUSES.includes(String(emp.status).toLowerCase())) return true;
  if (emp.deactivation_reason && String(emp.deactivation_reason).trim()) return true;
  if (emp.leaving_date && String(emp.leaving_date).slice(0, 10) <= today) return true;
  if (emp.id && separatedIds?.has(emp.id)) return true;
  return false;
}
