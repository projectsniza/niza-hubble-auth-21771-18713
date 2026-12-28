// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { applySafetyScope, isTaskDueSoon, isTaskOverdue, safetyFiles, safetyLabel, storageSafeName } from './nizaSafe';
import { buildIncidentHtml, buildRiskHtml } from './safetyPrint';

const now = new Date(2026, 6, 10, 15, 0);
const printedOn = new Date(2026, 6, 10, 15, 0);

describe('task due dates', () => {
  test('a task due today is not overdue', () => {
    expect(isTaskOverdue({ status: 'assigned', due_date: '2026-07-10' }, now)).toBe(false);
    expect(isTaskDueSoon({ status: 'assigned', due_date: '2026-07-10' }, now)).toBe(true);
  });
  test('a task is overdue from the next day, unless it is finished', () => {
    expect(isTaskOverdue({ status: 'in_progress', due_date: '2026-07-09' }, now)).toBe(true);
    expect(isTaskOverdue({ status: 'completed', due_date: '2026-07-09' }, now)).toBe(false);
    expect(isTaskOverdue({ status: 'verified', due_date: '2026-07-09' }, now)).toBe(false);
  });
  test('due soon covers seven days', () => {
    expect(isTaskDueSoon({ status: 'assigned', due_date: '2026-07-17' }, now)).toBe(true);
    expect(isTaskDueSoon({ status: 'assigned', due_date: '2026-07-18' }, now)).toBe(false);
  });
});

describe('scope', () => {
  const calls = (user: unknown, filter?: unknown) => {
    const made: unknown[] = [];
    const q = { eq: (k: string, v: string) => { made.push([k, v]); return q; }, in: (k: string, v: string[]) => { made.push([k, v]); return q; } };
    applySafetyScope(q, user as never, filter as never);
    return made;
  };
  test('a store account stays on its own branch whatever the filter says', () => {
    expect(calls({ role: 'manager', branchId: 'b1' }, { viewMode: 'branch', org: 'o2', branch: 'b2' })).toEqual([['branch_id', 'b1']]);
  });
  test('HR with several branches sees all of them', () => {
    expect(calls({ role: 'hr', hrAccessLevel: 'branch', branchId: 'b1', branchIds: ['b1', 'b2'] })).toEqual([['branch_id', ['b1', 'b2']]]);
  });
  test('a super admin is not limited', () => {
    expect(calls({ role: 'super_admin' })).toEqual([]);
  });
});

test('stored values read as words, and attachments load from either format', () => {
  expect(safetyLabel('electric_shock')).toBe('Electric shock');
  expect(safetyFiles('[{"name":"a.jpg","path":"x/a.jpg"}]')).toHaveLength(1);
  expect(safetyFiles('not json')).toEqual([]);
  expect(storageSafeName('Kitchen [north] #2 é.jpg')).toBe('Kitchen_north_2_e_.jpg');
});

describe('printouts', () => {
  const incident = {
    id: 'abcdef1234', title: 'Slip <b>', incident_type: 'accident', status: 'actions_taken', incident_date: '2026-07-01T10:00:00Z',
    description: 'Fell & hurt < 5 min', victim_name: 'Ann', injury_type: 'electric_shock',
    medical_documents: { severity: 'minor', completed_date: '2026-07-02', body_part_injured: 'hand' }, images: [{ name: 'photo.jpg', path: 'p' }],
  };
  test('an accident prints every value once, in words, with the store', () => {
    const html = buildIncidentHtml(incident, { organization: 'Org', branch: 'Store 1', person: 'Sam', printedOn });
    expect(html.split('Fell &amp; hurt &lt; 5 min')).toHaveLength(2);
    expect(html).not.toContain('Slip <b>');
    for (const text of ['Electric Shock', 'Hand / Wrist', 'Actions taken', '2 July 2026', 'Org - Store 1', 'Sam', 'photo.jpg']) expect(html).toContain(text);
    expect(html).not.toContain('Witnesses');
  });
  test('an incident is not printed as near_miss, or with an injury nobody entered', () => {
    const html = buildIncidentHtml({ ...incident, incident_type: 'near_miss', injury_type: '', victim_name: '', medical_documents: { severity: 'minor', person_type: 'employee' } }, { printedOn });
    expect(html).not.toContain('near_miss');
    expect(html).not.toContain('Severity');
    expect(html).not.toContain('Person I');
  });
  test('risk records print their status and priority in words', () => {
    expect(buildRiskHtml({ title: 'Wet floor', status: 'under_review', risk_level: 'high' }, 'risk', { printedOn })).toContain('Under review');
    expect(buildRiskHtml({ title: 'Wire', status: 'actions_assigned', priority: 'high' }, 'hazard', { printedOn })).toContain('Actions assigned');
    expect(buildRiskHtml({ chemical_name: 'Bleach', status: 'draft', sds_expiry_date: '2027-01-05' }, 'coshh', { printedOn })).toContain('5 January 2027');
  });
});
