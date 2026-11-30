// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { employeeHasLeft } from './employeeLeft';

describe('employeeHasLeft', () => {
  const today = '2026-11-30';
  test('active staff are not leavers', () => {
    expect(employeeHasLeft({ id: 'a', status: 'active' }, new Set(), today)).toBe(false);
    expect(employeeHasLeft({ id: 'a', status: 'active', leaving_date: '2026-12-31' }, new Set(), today)).toBe(false);
  });
  test('any one leaving record counts', () => {
    expect(employeeHasLeft({ id: 'a', status: 'inactive' }, new Set(), today)).toBe(true);
    expect(employeeHasLeft({ id: 'a', status: 'terminated' }, new Set(), today)).toBe(true);
    expect(employeeHasLeft({ id: 'a', status: 'active', deactivation_reason: 'resigned' }, new Set(), today)).toBe(true);
    expect(employeeHasLeft({ id: 'a', status: 'active', leaving_date: '2026-11-01' }, new Set(), today)).toBe(true);
    expect(employeeHasLeft({ id: 'a', status: 'active' }, new Set(['a']), today)).toBe(true);
  });
  test('no employee means no decision', () => {
    expect(employeeHasLeft(null, new Set(), today)).toBe(false);
  });
});
