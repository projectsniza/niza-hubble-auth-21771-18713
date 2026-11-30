import type { BaseRole, Feature, FeatureKind } from '../types';

export const ALL: BaseRole[] = ['super_admin', 'hr', 'manager', 'employee'];
export const ADMINS: BaseRole[] = ['super_admin', 'hr'];
export const SA: BaseRole[] = ['super_admin'];
export const STAFF_OPS: BaseRole[] = ['super_admin', 'hr', 'manager'];

/** Short feature constructor so the data files stay readable. */
export function f(id: string, name: string, kind: FeatureKind, what: string, extra: Partial<Feature> = {}): Feature {
  return { id, name, kind, what, ...extra };
}
