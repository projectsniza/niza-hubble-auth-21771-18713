import { supabase } from '@/integrations/supabase/client';
import { deleteRecord, updateRecord } from '@/lib/recordChanges';
import { getOrCreateEmployeeFolder } from '@/lib/ensureEmployeeDocuments';
import { chunkValues, fetchAllPages } from '@/lib/supabasePagination';
import { todayUK } from '@/lib/ukDate';

/**
 * Delete an employee. Timesheets are deleted together with the employee, which would wipe their pay
 * history, so someone who has timesheets is deactivated instead: gone from scheduling, history kept.
 */
export async function removeEmployee(id: string, userId?: string): Promise<'deleted' | 'deactivated'> {
  const { count, error: countError } = await supabase
    .from('timesheets')
    .select('id', { count: 'exact', head: true })
    .eq('employee_id', id);
  // Not knowing is not the same as "no timesheets".
  if (countError || count === null) {
    throw new Error('Could not check this person\'s timesheets, so nothing was deleted. Please try again.');
  }

  const { data: employee, error: readError } = await supabase
    .from('employees')
    .select('*, organizations(id, name), branches(id, name)')
    .eq('id', id)
    .maybeSingle();
  if (readError) throw readError;

  if (count > 0) {
    await updateRecord('employees', id, { status: 'terminated', leaving_date: employee?.leaving_date || todayUK() });
    // Block the login too, like deactivating does.
    const login = supabase.from('profiles').update({ is_active: false });
    const blocked = employee?.user_id
      ? await login.eq('id', employee.user_id)
      : employee?.email
        ? await login.eq('email', employee.email)
        : null;
    if (blocked?.error) throw new Error('Employee deactivated, but the login could not be blocked: ' + blocked.error.message);
    return 'deactivated';
  }

  // The database deletes an employee's folder and documents together with the employee. They must be
  // kept, so they are unlinked first (and linked again if the employee cannot be deleted after all).
  const kept = employee ? await unlinkRecords(id, await getOrCreateEmployeeFolder(id, employee, userId)) : null;
  try {
    await deleteRecord('employees', id);
  } catch (error) {
    await kept?.undo();
    throw error;
  }
  // Nobody is left to renew these documents for.
  if (kept?.documentIds.length) {
    for (const ids of chunkValues(kept.documentIds)) {
      const { error } = await supabase.from('documents').update({ alerts_enabled: false }).in('id', ids);
      if (error) console.error('Could not switch off reminders for a deleted employee:', error);
    }
  }
  return 'deleted';
}

async function unlinkRecords(employeeId: string, folderId: string | null) {
  const documents = await fetchAllPages<{ id: string; folder_id: string | null }>((from, to) =>
    supabase.from('documents').select('id, folder_id').eq('employee_id', employeeId).order('id').range(from, to));
  const { data: folders, error: folderError } = await supabase.from('folders').select('id').eq('employee_id', employeeId);
  if (folderError) throw folderError;
  if (documents.length > 0 && !folderId) {
    throw new Error('Their documents have no folder to stay in, so nothing was deleted. Check the employee has a branch and try again.');
  }

  const documentIds = documents.map(d => d.id);
  const folderIds = (folders || []).map(f => f.id);
  const undo = async () => {
    for (const ids of chunkValues(documentIds)) {
      const { error } = await supabase.from('documents').update({ employee_id: employeeId }).in('id', ids);
      if (error) console.error('Could not link documents to the employee again:', error);
    }
    if (folderIds.length) {
      const { error } = await supabase.from('folders').update({ employee_id: employeeId }).in('id', folderIds);
      if (error) console.error('Could not link the folder to the employee again:', error);
    }
  };

  try {
    let unlinked = 0;
    for (const ids of chunkValues(documentIds)) {
      const { data, error } = await supabase.from('documents')
        .update({ employee_id: null, folder_id: folderId }).in('id', ids).select('id');
      if (error) throw error;
      unlinked += data?.length || 0;
    }
    if (folderIds.length) {
      const { data, error } = await supabase.from('folders').update({ employee_id: null }).in('id', folderIds).select('id');
      if (error) throw error;
      unlinked += data?.length || 0;
    }
    if (unlinked < documentIds.length + folderIds.length) throw new Error('not every record could be changed');
  } catch (error) {
    await undo();
    console.error('Could not keep the documents of an employee being deleted:', error);
    throw new Error('Nothing was deleted: their documents could not be kept safely with your account. Ask a Super Admin to delete this person.');
  }
  return { documentIds, undo };
}

export const REMOVAL_MESSAGE = {
  deleted: 'Employee deleted. Uploaded documents are kept in Company Documents.',
  deactivated: 'This employee has timesheet records, so they were deactivated instead of deleted. Their history is kept.',
} as const;

/** Take a contract back from the Super Admin's list so it can be corrected and sent again. */
export async function withdrawContract(employeeId: string): Promise<void> {
  const { data, error } = await supabase
    .from('contract_approvals')
    .update({ status: 'draft' })
    .eq('employee_id', employeeId)
    .eq('status', 'pending')
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('This contract is no longer waiting for approval. Refresh the page to see where it stands.');

  const { error: stepError } = await supabase
    .from('employee_onboarding')
    .update({ contract_submitted_for_approval: false })
    .eq('employee_id', employeeId);
  if (stepError) throw stepError;
  const { error: statusError } = await supabase
    .from('employees')
    .update({ status: 'onboarding' })
    .eq('id', employeeId)
    .eq('status', 'awaiting_approval');
  if (statusError) throw statusError;
}
