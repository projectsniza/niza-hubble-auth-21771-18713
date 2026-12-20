import { supabase } from '@/integrations/supabase/client';
import { chunkValues, fetchAllPages } from '@/lib/supabasePagination';
import { employeeHasLeft } from '@/lib/employeeLeft';
import { todayUK } from '@/lib/ukDate';
import { alertWindow, documentAlert, DOCUMENT_ALERT_COLUMNS, type DocumentAlert, type FollowUpSettingsRow } from '@/lib/documentAlerts';

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface DueDocument {
  doc: any;
  /** The document's employee: its own, its folder's, or the one in its file path */
  employee: any | null;
  alert: DocumentAlert;
  /** Longest reminder interval that applied */
  windowDays: number;
}

const EMPLOYEE = `id, first_name, last_name, email, job_title, status, deactivation_reason, leaving_date,
  branch_id, organization_id, organizations(name), branches(name)`;

const employeeIdOf = (doc: any): string | null =>
  doc.employee?.id || doc.employee_id || doc.folder?.employee_id ||
  String(doc.file_path || '').match(/employees\/([0-9a-fA-F-]{36})/)?.[1] || null;

async function load(fixedWindow?: number): Promise<DueDocument[]> {
  let settings: FollowUpSettingsRow[] = [];
  if (fixedWindow === undefined) {
    const { data, error } = await supabase
      .from('document_follow_up_settings')
      .select('organization_id, follow_up_intervals, is_active');
    if (error) throw error;
    settings = (data || []) as FollowUpSettingsRow[];
  }
  const windows = [null, ...settings.map(s => s.organization_id)].map(id => alertWindow(settings, id));
  const open = windows.filter((w): w is number => w !== null);
  if (fixedWindow === undefined && open.length === 0) return []; // reminders are switched off
  const widest = fixedWindow ?? Math.max(...open);
  const horizon = new Date(Date.parse(`${todayUK()}T00:00:00Z`) + widest * 86_400_000).toISOString().slice(0, 10);

  const docs = await fetchAllPages<any>((from, to) => (supabase.from('documents') as any)
    .select(`id, title, file_name, file_path, expiry_date, follow_up_date, created_at, folder_id, employee_id, ${DOCUMENT_ALERT_COLUMNS},
      employee:employees(${EMPLOYEE}),
      folder:folders(id, name, path, folder_type, parent_id, employee_id, branch_id, organization_id)`)
    .eq('alerts_enabled', true)
    .is('replaced_by_id', null)
    .or(`expiry_date.lte.${horizon},follow_up_date.lte.${horizon}`)
    .order('id')
    .range(from, to));

  const employees = new Map<string, any>();
  const missing = [...new Set(docs.filter(d => !d.employee).map(employeeIdOf).filter(Boolean))] as string[];
  for (const ids of chunkValues(missing)) {
    const { data } = await supabase.from('employees').select(EMPLOYEE).in('id', ids);
    (data || []).forEach((e: any) => employees.set(e.id, e));
  }

  // People marked as left in Scheduling's staff list (their status may still say active).
  const separated = new Set<string>();
  const everyone = [...new Set(docs.map(employeeIdOf).filter(Boolean))] as string[];
  for (const ids of chunkValues(everyone)) {
    const { data } = await supabase.from('employee_separations').select('employee_id').in('employee_id', ids).lte('left_on', todayUK());
    (data || []).forEach((r: any) => separated.add(r.employee_id));
  }

  const due: DueDocument[] = [];
  for (const doc of docs) {
    const employee = doc.employee || employees.get(employeeIdOf(doc) || '') || null;
    if (employeeHasLeft(employee, separated)) continue;
    const windowDays = fixedWindow ?? alertWindow(settings, employee?.organization_id);
    if (windowDays === null) continue;
    const alert = documentAlert(doc, windowDays);
    if (alert) due.push({ doc, employee, alert, windowDays });
  }
  return due.sort((a, b) => a.alert.dueDate.localeCompare(b.alert.dueDate));
}

// The popup, the menu badge and Overview ask at about the same time: one answer serves them for a few seconds.
let cached: { userId: string; at: number; result: Promise<DueDocument[]> } | null = null;

/** Documents whose reminder is due now for this login, earliest first (snoozed and acknowledged ones included). */
export function fetchDueDocuments(userId: string): Promise<DueDocument[]> {
  if (!cached || cached.userId !== userId || Date.now() - cached.at > 20_000) {
    const result = load();
    cached = { userId, at: Date.now(), result };
    result.catch(() => { if (cached?.result === result) cached = null; });
  }
  return cached.result;
}

/** Same rule with a fixed number of days, whatever the reminder settings say. */
export const fetchDueDocumentsWithin = (days: number) => load(days);

const CHANGED = 'niza-document-alerts-changed';

/** Call after changing a document's dates or reminders, so every counter follows. */
export function documentAlertsChanged() {
  cached = null;
  window.dispatchEvent(new Event(CHANGED));
}

export function onDocumentAlertsChanged(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}
