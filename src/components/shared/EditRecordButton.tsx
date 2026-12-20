import { useId, useState, type ReactNode } from 'react';
import { Loader2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { changeErrorMessage } from '@/lib/recordChanges';

export type EditValue = string | boolean;
export type EditValues = Record<string, EditValue>;

export interface EditOption { value: string; label: string }

export interface EditField {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'date' | 'datetime-local' | 'number' | 'select' | 'switch';
  options?: EditOption[] | ((values: EditValues) => EditOption[]);
  /** Only shown (and checked) while this is true for the current values. */
  visible?: (values: EditValues) => boolean;
  required?: boolean;
  min?: number;
  step?: string;
  hint?: string;
}

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: EditField[];
  /** Read once, when the dialog opens. */
  initial: EditValues;
  /** Throw to keep the dialog open and show the message. */
  onSave: (values: EditValues) => Promise<unknown> | unknown;
  successMessage?: string;
}

function EditRecordForm({ onOpenChange, title, description, fields, initial, onSave, successMessage }: DialogProps) {
  const formId = useId();
  const [values, setValues] = useState<EditValues>(initial);
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: EditValue) => setValues((prev) => ({ ...prev, [key]: value }));

  const shown = fields.filter((field) => !field.visible || field.visible(values));

  const save = async () => {
    for (const field of shown) {
      const value = values[field.key];
      const text = typeof value === 'string' ? value.trim() : value;
      if (field.required && text === '') {
        toast.error(`${field.label} is required`);
        return;
      }
      if (field.type === 'number' && text !== '') {
        const number = Number(text);
        if (!Number.isFinite(number) || (field.min !== undefined && number < field.min)) {
          toast.error(`${field.label} is not a valid number`);
          return;
        }
      }
    }
    setBusy(true);
    try {
      await onSave(values);
      if (successMessage) toast.success(successMessage);
      onOpenChange(false);
    } catch (error) {
      toast.error(changeErrorMessage(error, 'Could not save the changes'));
    } finally {
      setBusy(false);
    }
  };

  const control = (field: EditField): ReactNode => {
    const id = `${formId}-${field.key}`;
    const value = values[field.key];
    if (field.type === 'switch') {
      return <Switch id={id} checked={value === true} onCheckedChange={(v) => set(field.key, v)} />;
    }
    const text = typeof value === 'string' ? value : '';
    if (field.type === 'textarea') {
      return <Textarea id={id} rows={3} value={text} onChange={(e) => set(field.key, e.target.value)} />;
    }
    if (field.type === 'select') {
      // Keep a stored value that is no longer in the list visible and selectable.
      const options = typeof field.options === 'function' ? field.options(values) : field.options ?? [];
      const all = text && !options.some((o) => o.value === text) ? [{ value: text, label: text }, ...options] : options;
      return (
        <Select value={text} onValueChange={(v) => set(field.key, v)}>
          <SelectTrigger id={id}><SelectValue placeholder="Select..." /></SelectTrigger>
          <SelectContent>
            {all.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      );
    }
    return (
      <Input
        id={id}
        type={field.type ?? 'text'}
        min={field.min}
        step={field.step ?? (field.type === 'number' ? 'any' : undefined)}
        value={text}
        onChange={(e) => set(field.key, e.target.value)}
      />
    );
  };

  return (
    <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className={description ? undefined : 'sr-only'}>{description ?? title}</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); void save(); }}>
        {shown.map((field) => (
          <div key={field.key} className={field.type === 'switch' ? 'flex items-center justify-between gap-3' : 'space-y-2'}>
            <Label htmlFor={`${formId}-${field.key}`}>{field.label}{field.required ? ' *' : ''}</Label>
            {control(field)}
            {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
          </div>
        ))}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save changes
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

/** Edit form for one record. The form is created fresh each time it opens. */
export function EditRecordDialog(props: DialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <EditRecordForm {...props} />}
    </Dialog>
  );
}

type ButtonRest = Omit<ButtonProps, 'onClick' | 'title'>;
interface Props extends ButtonRest, Omit<DialogProps, 'open' | 'onOpenChange'> {
  label?: string;
}

/** A pencil button that opens the edit form. */
export default function EditRecordButton({
  title, description, fields, initial, onSave, successMessage,
  label = 'Edit', children, variant = 'ghost', size = 'icon', ...rest
}: Props) {
  const [open, setOpen] = useState(false);
  return (
    // React bubbles clicks through portals, so stop them reaching a clickable row.
    <span className="contents" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Button type="button" variant={variant} size={size} title={label} aria-label={label} onClick={() => setOpen(true)} {...rest}>
        {children ?? <Pencil className="h-4 w-4" />}
      </Button>
      <EditRecordDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        fields={fields}
        initial={initial}
        onSave={onSave}
        successMessage={successMessage}
      />
    </span>
  );
}
