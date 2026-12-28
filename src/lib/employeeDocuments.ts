import { supabase } from '@/integrations/supabase/client';
import { updateRecord } from '@/lib/recordChanges';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface SavedDocument { document: any; replaceFailed: boolean }

/**
 * Upload a file and file it against an employee. The documents it takes the place of are kept as
 * history and stop reminding. If the record cannot be saved, the uploaded file is taken away again,
 * so nothing is left half done.
 */
export async function saveEmployeeDocument(options: {
  employeeId: string;
  folderId: string | null;
  title: string;
  file: File;
  /** Storage path without the extension */
  path: string;
  userId?: string;
  replacesIds?: string[];
  extra?: Record<string, unknown>;
}): Promise<SavedDocument> {
  const { employeeId, folderId, title, file, userId, replacesIds = [], extra = {} } = options;
  const extension = file.name.includes('.') ? file.name.split('.').pop() : 'bin';
  const filePath = `${options.path}.${extension}`;

  const { error: uploadError } = await supabase.storage.from('documents').upload(filePath, file);
  if (uploadError) throw uploadError;

  const { data: document, error } = await supabase
    .from('documents')
    .insert({
      title,
      file_name: file.name,
      file_path: filePath,
      file_type: file.type,
      file_size: file.size,
      employee_id: employeeId,
      folder_id: folderId,
      uploaded_by: userId || null,
      ...extra,
    } as any)
    .select('*')
    .single();
  if (error) {
    await supabase.storage.from('documents').remove([filePath]);
    throw error;
  }

  let replaceFailed = false;
  for (const oldId of replacesIds) {
    if (!oldId || oldId === document.id) continue;
    try {
      await updateRecord('documents', oldId, { replaced_by_id: document.id });
    } catch (replaceError) {
      replaceFailed = true;
      console.error('Could not mark the old document as replaced:', replaceError);
    }
  }
  return { document, replaceFailed };
}

/** Ids of the current document records that point at a stored file. */
export async function documentIdsForFile(employeeId: string, filePath?: string | null): Promise<string[]> {
  if (!filePath) return [];
  const { data, error } = await supabase
    .from('documents')
    .select('id')
    .eq('employee_id', employeeId)
    .eq('file_path', filePath)
    .is('replaced_by_id', null);
  if (error) throw error;
  return (data || []).map(d => d.id);
}

/** Open a stored file. The tab is opened first, or the browser blocks it as a pop-up. */
export async function openStoredFile(filePath: string): Promise<void> {
  const win = window.open('', '_blank');
  const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 3600);
  if (error || !data?.signedUrl) {
    win?.close();
    throw error || new Error('File not found');
  }
  if (win) win.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
}
