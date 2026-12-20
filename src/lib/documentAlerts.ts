import { todayUK, toUKDate } from '@/lib/ukDate';

/**
 * The one rule for "does this document need a reminder?". The popup, to-do list, menu badge, Overview and the
 * Documents tabs all use it; supabase/functions/document-expiry-alerts follows the same rule for the emails.
 */
export interface DocumentAlertFields {
  expiry_date?: string | null;
  follow_up_date?: string | null;
  alerts_enabled?: boolean | null;
  /** The expiry date somebody pressed "Mark complete" for. A different expiry date alerts again. */
  alerts_completed_for?: string | null;
  alerts_snoozed_until?: string | null;
  alerts_acknowledged_at?: string | null;
  /** The newer document that took this one's place. */
  replaced_by_id?: string | null;
}

export const DOCUMENT_ALERT_COLUMNS =
  'alerts_enabled, alerts_completed_for, alerts_snoozed_until, alerts_acknowledged_at, replaced_by_id';

export interface DocumentAlert {
  kind: 'expiry' | 'follow_up';
  /** yyyy-mm-dd */
  dueDate: string;
  /** Days until due; negative = overdue */
  days: number;
  overdue: boolean;
  snoozed: boolean;
  acknowledged: boolean;
}

const day = (value: string) => value.slice(0, 10);
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Why this document stays quiet, or null when its reminders are on. */
export function alertsOffReason(doc: DocumentAlertFields): 'replaced' | 'off' | 'completed' | null {
  if (doc.replaced_by_id) return 'replaced';
  if (doc.alerts_enabled === false) return 'off';
  if (doc.expiry_date && doc.alerts_completed_for && day(doc.alerts_completed_for) === day(doc.expiry_date)) return 'completed';
  return null;
}

/** What is due for this document within `windowDays` (or overdue), or null. The earlier of the two dates counts. */
export function documentAlert(doc: DocumentAlertFields, windowDays: number, now: Date = new Date()): DocumentAlert | null {
  const off = alertsOffReason(doc);
  if (off === 'replaced' || off === 'off') return null;
  const today = toUKDate(now);
  const acknowledgedOn = doc.alerts_acknowledged_at ? toUKDate(doc.alerts_acknowledged_at) : null;
  const due = [
    doc.expiry_date && off !== 'completed' ? { kind: 'expiry' as const, dueDate: day(doc.expiry_date) } : null,
    doc.follow_up_date ? { kind: 'follow_up' as const, dueDate: day(doc.follow_up_date) } : null,
  ]
    .filter((d): d is NonNullable<typeof d> => d !== null)
    .map(d => {
      const days = daysBetween(today, d.dueDate);
      const overdue = days < 0;
      // Acknowledging "due soon" does not hide it once the date has passed.
      return { ...d, days, overdue, acknowledged: !!acknowledgedOn && !(overdue && acknowledgedOn <= d.dueDate) };
    })
    .filter(d => d.days <= windowDays)
    .sort((x, y) => x.days - y.days);
  // An acknowledged date must not hide the other one.
  const next = due.find(d => !d.acknowledged) ?? due[0];
  if (!next) return null;
  return { ...next, snoozed: !!doc.alerts_snoozed_until && new Date(doc.alerts_snoozed_until) > now };
}

/**
 * What "Mark complete" saves. A follow-up date that is due is finished and cleared; an expiry date that is due is
 * remembered as handled. A date further away is left alone, so it still reminds later.
 */
export function completeChanges(doc: DocumentAlertFields, windowDays: number): Record<string, string | null> {
  const limit = (value: string) => daysBetween(todayUK(), day(value)) <= windowDays;
  const changes: Record<string, string | null> = {};
  if (doc.follow_up_date && limit(doc.follow_up_date)) changes.follow_up_date = null;
  if (doc.expiry_date && limit(doc.expiry_date)) changes.alerts_completed_for = day(doc.expiry_date);
  return changes;
}

/** Switch one document's reminders on (undoing replaced / completed too) or off. */
export const alertSwitchChanges = (on: boolean) =>
  on ? { alerts_enabled: true, alerts_completed_for: null, replaced_by_id: null } : { alerts_enabled: false };

/** The follow-up settings row for an organisation, as the email function reads it. null = switched off. */
export interface FollowUpSettingsRow {
  organization_id: string | null;
  follow_up_intervals: number[] | null;
  is_active: boolean | null;
}

export function alertWindow(rows: FollowUpSettingsRow[], organizationId: string | null | undefined): number | null {
  const row = (organizationId && rows.find(r => r.organization_id === organizationId)) || rows.find(r => r.organization_id === null);
  if (!row) return 30;
  if (row.is_active === false) return null;
  const list = (row.follow_up_intervals || []).filter(n => Number.isFinite(n) && n >= 0);
  return list.length ? Math.max(...list) : 30;
}
