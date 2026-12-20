import { useEffect, useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/supabasePagination';
import { changeErrorMessage, updateRecord } from '@/lib/recordChanges';
import { formatUKDate } from '@/lib/ukDate';
import { toast } from 'sonner';

export interface UploadDetails {
  expiryDate: string;
  alerts: boolean;
  /** Document this upload takes the place of ('' = none) */
  replacesId: string;
}

export interface ReplaceableDocument { id: string; title: string; expiry_date: string | null }

const NONE = 'none';

/** Documents an upload could take the place of: those in the folder, plus the employee's own. */
export function useReplaceableDocuments(open: boolean, folderId?: string | null, employeeId?: string | null) {
  const [documents, setDocuments] = useState<ReplaceableDocument[]>([]);
  useEffect(() => {
    setDocuments([]);
    const filters = [folderId && `folder_id.eq.${folderId}`, employeeId && `employee_id.eq.${employeeId}`].filter(Boolean);
    if (!open || filters.length === 0) return;
    let current = true;
    fetchAllPages<ReplaceableDocument>((from, to) => supabase
      .from('documents')
      .select('id, title, expiry_date')
      .or(filters.join(','))
      .is('replaced_by_id', null)
      .order('title').order('id')
      .range(from, to))
      .then(rows => { if (current) setDocuments(rows); })
      .catch(error => {
        console.error('Could not list documents to replace:', error);
        if (current) toast.error('The existing documents could not be loaded, so "Replaces" is empty.');
      });
    return () => { current = false; };
  }, [open, folderId, employeeId]);
  return documents;
}

/** The document columns for these choices. */
export const uploadDetailColumns = (details: UploadDetails) => ({
  expiry_date: details.expiryDate || null,
  alerts_enabled: details.alerts,
});

/** After the new document is saved: the old one is kept as history and stops reminding. */
export async function markReplaced(oldId: string, newId: string) {
  if (!oldId) return;
  try {
    await updateRecord('documents', oldId, { replaced_by_id: newId });
  } catch (error) {
    toast.error(`The new document is saved, but the old one could not be marked as replaced, so it will keep reminding. ${changeErrorMessage(error, '')}`);
  }
}

export function ReplaceAndAlertFields({ value, onChange, documents }: {
  value: UploadDetails;
  onChange: (value: UploadDetails) => void;
  documents: ReplaceableDocument[];
}) {
  const id = useId();
  return (
    <>
      {documents.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-replaces`}>Replaces an older document?</Label>
          <Select value={value.replacesId || NONE} onValueChange={v => onChange({ ...value, replacesId: v === NONE ? '' : v })}>
            <SelectTrigger id={`${id}-replaces`}><SelectValue /></SelectTrigger>
            <SelectContent className="z-[80] max-h-72">
              <SelectItem value={NONE}>No, keep both</SelectItem>
              {documents.map(d => (
                <SelectItem key={d.id} value={d.id}>
                  {d.title}{d.expiry_date ? ` (expires ${formatUKDate(d.expiry_date)})` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {value.replacesId && (
            <p className="text-xs text-muted-foreground">The old document stays in the folder as history, and its reminders and emails stop.</p>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor={`${id}-alerts`}>Expiry reminders</Label>
          <p className="text-xs text-muted-foreground">Popup and email reminders for this document. You can change this later.</p>
        </div>
        <Switch id={`${id}-alerts`} checked={value.alerts} onCheckedChange={alerts => onChange({ ...value, alerts })} />
      </div>
    </>
  );
}

interface DialogItem { key: string; name: string; expiryDate?: string }

interface DialogProps {
  /** null = closed */
  items: DialogItem[] | null;
  title: string;
  description: string;
  confirmText: string;
  folderId?: string | null;
  employeeId?: string | null;
  onCancel: () => void;
  /** One entry per item, in the same order */
  onConfirm: (details: UploadDetails[]) => Promise<unknown> | unknown;
}

function DetailsForm({ items, title, description, confirmText, folderId, employeeId, onCancel, onConfirm }: DialogProps & { items: DialogItem[] }) {
  const id = useId();
  const documents = useReplaceableDocuments(true, folderId, employeeId);
  const [details, setDetails] = useState<UploadDetails[]>(() =>
    items.map(item => ({ expiryDate: item.expiryDate || '', alerts: true, replacesId: '' })));
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(details);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
        {items.map((item, index) => {
          const value = details[index];
          const set = (next: UploadDetails) => setDetails(prev => prev.map((d, i) => (i === index ? next : d)));
          // One old document can only be replaced by one of these files.
          const taken = new Set(details.filter((_, i) => i !== index).map(d => d.replacesId));
          return (
            <div key={item.key} className="rounded-lg border p-4 space-y-4">
              <p className="text-sm font-medium break-all">{item.name}</p>
              <div className="space-y-2">
                <Label htmlFor={`${id}-${index}`}>Expiry Date (optional)</Label>
                <Input id={`${id}-${index}`} type="date" value={value.expiryDate} onChange={e => set({ ...value, expiryDate: e.target.value })} />
              </div>
              <ReplaceAndAlertFields value={value} onChange={set} documents={documents.filter(d => !taken.has(d.id))} />
            </div>
          );
        })}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button type="button" disabled={busy} onClick={confirm}>
          {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {confirmText}
        </Button>
      </DialogFooter>
    </>
  );
}

/** Asks for expiry date, reminders and "replaces" before files are saved or a submission is approved. */
export function UploadDetailsDialog(props: DialogProps) {
  return (
    <Dialog open={!!props.items} onOpenChange={open => { if (!open) props.onCancel(); }}>
      <DialogContent className="max-w-lg">
        {props.items && <DetailsForm key={props.items.map(i => i.key).join('|')} {...props} items={props.items} />}
      </DialogContent>
    </Dialog>
  );
}
