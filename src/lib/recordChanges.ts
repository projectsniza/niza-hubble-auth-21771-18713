import { supabase } from '@/integrations/supabase/client';

/**
 * The database answers a refused change with "0 rows", not with an error.
 * These helpers turn that into a message, so a button never claims to have
 * saved or deleted something it did not.
 */
const NOT_ALLOWED = 'Nothing was changed: you do not have permission for this record, or it no longer exists.';

// Table names come from the callers in this codebase, never from user input.
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function updateRecord(
  table: string,
  id: string,
  patch: Record<string, unknown>,
  match: Record<string, string> = {},
): Promise<void> {
  const { data, error } = await (supabase.from(table as any) as any)
    .update(patch)
    .eq('id', id)
    .match(match)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error(NOT_ALLOWED);
}

export async function deleteRecord(
  table: string,
  id: string,
  match: Record<string, string> = {},
): Promise<void> {
  const { data, error } = await (supabase.from(table as any) as any)
    .delete()
    .eq('id', id)
    .match(match)
    .select('id');
  if (error?.code === '23503') throw new Error('This cannot be deleted because other records are linked to it. Remove those first.');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error(NOT_ALLOWED);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const changeErrorMessage = (error: unknown, fallback: string): string => {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' && message ? message : fallback;
};
