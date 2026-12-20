// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { alertsOffReason, alertSwitchChanges, alertWindow, completeChanges, documentAlert } from './documentAlerts';
import { todayUK } from './ukDate';

const now = new Date('2026-12-20T10:00:00Z');
const doc = { expiry_date: '2026-12-30', alerts_enabled: true };

describe('documentAlert', () => {
  test('due soon, overdue, and too far away', () => {
    expect(documentAlert(doc, 30, now)).toMatchObject({ kind: 'expiry', days: 10, overdue: false });
    expect(documentAlert({ ...doc, expiry_date: '2026-12-19' }, 30, now)).toMatchObject({ days: -1, overdue: true });
    expect(documentAlert({ ...doc, expiry_date: '2026-12-20' }, 30, now)).toMatchObject({ days: 0, overdue: false });
    expect(documentAlert({ ...doc, expiry_date: '2027-03-01' }, 30, now)).toBeNull();
  });

  test('replaced and switched-off documents stay quiet', () => {
    expect(documentAlert({ ...doc, replaced_by_id: 'x' }, 30, now)).toBeNull();
    expect(documentAlert({ ...doc, alerts_enabled: false }, 30, now)).toBeNull();
  });

  test('complete silences that expiry date only: a new date reminds again', () => {
    const done = { ...doc, alerts_completed_for: '2026-12-30' };
    expect(documentAlert(done, 30, now)).toBeNull();
    expect(documentAlert({ ...done, follow_up_date: '2026-12-22' }, 30, now)).toMatchObject({ kind: 'follow_up' });
    expect(documentAlert({ ...done, expiry_date: '2027-01-10' }, 30, now)).toMatchObject({ kind: 'expiry', days: 21 });
  });

  test('an acknowledged reminder comes back once the date has passed', () => {
    const seen = { ...doc, alerts_acknowledged_at: '2026-12-18T09:00:00Z' };
    expect(documentAlert(seen, 30, now)?.acknowledged).toBe(true);
    expect(documentAlert({ ...seen, expiry_date: '2026-12-19' }, 30, now)?.acknowledged).toBe(false);
    expect(documentAlert({ ...seen, expiry_date: '2026-12-10' }, 30, now)?.acknowledged).toBe(true);
  });

  test('an acknowledged follow-up does not hide an expiry that passes later', () => {
    const both = { follow_up_date: '2026-12-01', expiry_date: '2026-12-19', alerts_acknowledged_at: '2026-12-03T09:00:00Z' };
    expect(documentAlert(both, 30, now)).toMatchObject({ kind: 'expiry', overdue: true, acknowledged: false });
  });

  test('snooze ends at its time', () => {
    expect(documentAlert({ ...doc, alerts_snoozed_until: '2026-12-20T11:00:00Z' }, 30, now)?.snoozed).toBe(true);
    expect(documentAlert({ ...doc, alerts_snoozed_until: '2026-12-20T09:00:00Z' }, 30, now)?.snoozed).toBe(false);
  });
});

test('mark complete leaves a date that is not due yet alone', () => {
  const today = todayUK();
  expect(completeChanges({ expiry_date: '2099-01-01', follow_up_date: today }, 30)).toEqual({ follow_up_date: null });
  expect(completeChanges({ expiry_date: today }, 30)).toEqual({ alerts_completed_for: today });
});

test('switching on undoes every reason for being quiet', () => {
  const quiet = { ...doc, alerts_enabled: false, replaced_by_id: 'x', alerts_completed_for: '2026-12-30' };
  expect(alertsOffReason(quiet)).toBe('replaced');
  expect(alertsOffReason({ ...quiet, ...alertSwitchChanges(true) })).toBeNull();
});

test('follow-up settings: own row first, then global, off means off', () => {
  const rows = [
    { organization_id: null, follow_up_intervals: [14, 60], is_active: true },
    { organization_id: 'a', follow_up_intervals: [7], is_active: false },
  ];
  expect(alertWindow(rows, 'b')).toBe(60);
  expect(alertWindow(rows, 'a')).toBeNull();
  expect(alertWindow([], null)).toBe(30);
});
