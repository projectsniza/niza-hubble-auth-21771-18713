import { addDays, format } from 'date-fns';
import type { AppUser } from '@/contexts/AuthContext';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface SafetyFile {
  name: string;
  path: string;
  size?: number;
  type?: string;
}

export const INCIDENT_STATUSES: Record<string, string> = {
  reported: 'Reported',
  investigation: 'Investigating',
  actions_taken: 'Actions taken',
  closed: 'Closed',
};

export const INCIDENT_TYPES: Record<string, string> = { accident: 'Accident', near_miss: 'Incident' };

export const INJURY_TYPES: Record<string, string> = {
  cut: 'Cut / Laceration',
  bruise: 'Bruise / Contusion',
  burn: 'Burn / Scald',
  sprain: 'Sprain / Strain',
  fracture: 'Fracture',
  dislocation: 'Dislocation',
  concussion: 'Concussion',
  electric_shock: 'Electric Shock',
  poisoning: 'Poisoning',
  other: 'Other',
};

export const BODY_PARTS: Record<string, string> = {
  head: 'Head',
  face: 'Face',
  eye: 'Eye',
  neck: 'Neck',
  shoulder: 'Shoulder',
  arm: 'Arm',
  hand: 'Hand / Wrist',
  finger: 'Finger',
  back: 'Back',
  chest: 'Chest',
  leg: 'Leg',
  knee: 'Knee',
  ankle: 'Ankle',
  foot: 'Foot',
  multiple: 'Multiple Areas',
};

export const SEVERITIES: Record<string, string> = {
  minor: 'Minor - First aid only',
  moderate: 'Moderate - Medical attention required',
  major: 'Major - Hospital treatment required',
  fatal: 'Fatal',
};

export type RiskKind = 'risk' | 'coshh' | 'hazard' | 'method';

export const RISK_KINDS: Record<RiskKind, { table: string; label: string; noun: string }> = {
  risk: { table: 'risk_assessments', label: 'Risk Assessment', noun: 'risk assessment' },
  coshh: { table: 'coshh_assessments', label: 'COSHH Assessment', noun: 'COSHH assessment' },
  hazard: { table: 'hazard_reports', label: 'Hazard Report', noun: 'hazard report' },
  method: { table: 'method_statements', label: 'Method Statement', noun: 'method statement' },
};

/** The statuses the database accepts for each kind of record. */
export const RISK_STATUSES: Record<RiskKind, Record<string, string>> = {
  risk: { draft: 'Draft', submitted: 'Submitted', under_review: 'Under review', approved: 'Approved', completed: 'Completed' },
  coshh: { draft: 'Draft', review: 'Under review', approved: 'Approved', active: 'Active', archived: 'Archived' },
  hazard: { reported: 'Reported', investigating: 'Investigating', actions_assigned: 'Actions assigned', resolved: 'Resolved', closed: 'Closed' },
  method: { draft: 'Draft', submitted: 'Submitted', approved: 'Approved', distributed: 'Distributed' },
};

/** A readable name for a stored value: the given label, or "electric_shock" as "Electric shock". */
export function safetyLabel(value?: string | null, labels: Record<string, string> = {}): string {
  if (!value) return '';
  if (labels[value]) return labels[value];
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Attachments are stored as a list, or by older screens as JSON text. */
export function safetyFiles(value: unknown): SafetyFile[] {
  let list = value;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  return Array.isArray(list) ? list.filter(f => f && typeof f === 'object' && f.path) : [];
}

/** The storage service refuses names with characters such as brackets, # or accents. */
export const storageSafeName = (name: string) =>
  name.normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').slice(-120) || 'file';

interface TaskLike {
  status?: string | null;
  due_date?: string | null;
}

export const isTaskDone = (task: TaskLike) => task.status === 'completed' || task.status === 'verified';

const dayOf = (date?: string | null) => (date || '').slice(0, 10);

/** Due dates are whole days: a task is late from the day after, not on the day itself. */
export const isTaskOverdue = (task: TaskLike, now = new Date()) =>
  !isTaskDone(task) && !!task.due_date && dayOf(task.due_date) < format(now, 'yyyy-MM-dd');

export const isTaskDueSoon = (task: TaskLike, now = new Date()) =>
  !isTaskDone(task) && !!task.due_date &&
  dayOf(task.due_date) >= format(now, 'yyyy-MM-dd') &&
  dayOf(task.due_date) <= format(addDays(now, 7), 'yyyy-MM-dd');

export type SafetyViewMode = 'all' | 'organization' | 'branch';

/** Limits a query to the records this user works with, then to the page filter. */
export function applySafetyScope<Q>(
  query: Q,
  user: AppUser | null,
  filter: { viewMode: SafetyViewMode; org: string; branch: string } = { viewMode: 'all', org: '', branch: '' },
): Q {
  const q = query as any;
  if (user?.role === 'manager' && user.branchId) return q.eq('branch_id', user.branchId);
  if (filter.viewMode === 'branch' && filter.branch) return q.eq('branch_id', filter.branch);
  if (filter.viewMode === 'organization' && filter.org) return q.eq('organization_id', filter.org);
  if (user?.role === 'hr') {
    if (user.hrAccessLevel === 'branch') {
      if (user.branchIds?.length) return q.in('branch_id', user.branchIds);
      if (user.branchId) return q.eq('branch_id', user.branchId);
    }
    if (user.organizationId) return q.eq('organization_id', user.organizationId);
  }
  return query;
}
