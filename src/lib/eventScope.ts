import type { AppUser } from '@/contexts/AuthContext';

type ScopeUser = Pick<AppUser, 'role' | 'organizationId' | 'branchId' | 'branchIds' | 'hrAccessLevel'>;

/**
 * Which events an HR or store login sees, as a PostgREST `or` filter. Null means no extra filter:
 * the database rules already limit the other roles. Only ids that exist are used, because
 * "organization_id.eq.undefined" makes the database refuse the whole request and the page looks empty.
 */
export function eventScopeFilter(user: ScopeUser | null | undefined): string | null {
  if (!user) return null;
  const branchIds = user.branchIds?.length ? user.branchIds : user.branchId ? [user.branchId] : [];
  const parts = ['visibility.eq.company'];

  if (user.role === 'hr') {
    if (user.hrAccessLevel === 'full' && !user.branchIds?.length) return null;
    if (user.hrAccessLevel === 'organization' && user.organizationId) {
      return `visibility.eq.company,organization_id.eq.${user.organizationId}`;
    }
  } else if (user.role !== 'manager') {
    return null;
  }

  if (user.organizationId) parts.push(`and(visibility.eq.organization,organization_id.eq.${user.organizationId})`);
  if (branchIds.length) parts.push(`and(visibility.eq.branch,branch_id.in.(${branchIds.join(',')}))`);
  return parts.join(',');
}

/** Event times are saved and shown exactly as typed, so they must not be moved by summer time. */
export const eventClockTime = (value: string): Date => new Date(value.slice(0, 16));
