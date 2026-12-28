import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { fetchAllPages, fetchInBatches } from '@/lib/supabasePagination';

export interface SafetyBranch { id: string; name: string; organization_id: string }

/** The organisations and branches this user can pick from, with their names for lists and printouts. */
export function useSafetyPlaces() {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<{ id: string; name: string }[]>([]);
  const [branches, setBranches] = useState<SafetyBranch[]>([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = async () => {
      const ownOrg = user.role === 'hr' ? user.organizationId : undefined;
      let orgQuery = supabase.from('organizations').select('id, name').order('name');
      if (ownOrg) orgQuery = orgQuery.eq('id', ownOrg);
      const [orgs, rows] = await Promise.all([
        orgQuery,
        fetchAllPages<SafetyBranch>((from, to) => {
          let query = supabase.from('branches').select('id, name, organization_id').order('name').order('id');
          if (ownOrg) query = query.eq('organization_id', ownOrg);
          return query.range(from, to);
        }),
      ]);
      if (orgs.error) throw orgs.error;
      if (cancelled) return;
      const own = user.role === 'hr' && user.hrAccessLevel === 'branch'
        ? (user.branchIds?.length ? user.branchIds : user.branchId ? [user.branchId] : [])
        : [];
      setOrganizations(orgs.data || []);
      setBranches(own.length ? rows.filter(b => own.includes(b.id)) : rows);
    };
    load().catch(error => console.error('Could not load organisations and branches:', error));
    return () => { cancelled = true; };
  }, [user]);

  return {
    organizations,
    branches,
    organizationName: (id?: string | null) => organizations.find(o => o.id === id)?.name,
    branchName: (id?: string | null) => branches.find(b => b.id === id)?.name,
  };
}

/** Names of the people behind a list of user ids. People this user may not see are simply left out. */
export async function loadPeopleNames(ids: (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  try {
    const rows = await fetchInBatches(unique, async batch => {
      const { data, error } = await supabase.from('profiles').select('id, name').in('id', batch);
      if (error) throw error;
      return data || [];
    });
    return Object.fromEntries(rows.filter(r => r.name).map(r => [r.id, r.name]));
  } catch (error) {
    console.error('Could not load names:', error);
    return {};
  }
}
