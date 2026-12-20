import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { changeErrorMessage } from '@/lib/recordChanges';

interface Props extends Omit<ButtonProps, 'onClick' | 'title'> {
  /** Question shown in the dialog, e.g. "Delete this payment?" */
  title: string;
  /** What will happen. */
  description: string;
  /** Tooltip and screen-reader name of the button. */
  label?: string;
  confirmText?: string;
  /** Shown on success. Leave out when onConfirm reports the result itself. */
  successMessage?: string;
  onConfirm: () => Promise<unknown> | unknown;
  /** Runs before the dialog opens, e.g. a passcode check. Call open() to continue. */
  guard?: (open: () => void) => void;
}

/** A delete button that always asks first, and stays open if the delete fails. */
export default function ConfirmDeleteButton({
  title,
  description,
  label = 'Delete',
  confirmText = 'Delete',
  successMessage,
  onConfirm,
  guard,
  children,
  className,
  variant = 'ghost',
  size = 'icon',
  ...rest
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      if (successMessage) toast.success(successMessage);
      setOpen(false);
    } catch (error) {
      toast.error(changeErrorMessage(error, 'Could not delete'));
    } finally {
      setBusy(false);
    }
  };

  return (
    // React bubbles clicks through portals, so stop them reaching a clickable row.
    <span className="contents" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Button
        type="button"
        variant={variant}
        size={size}
        title={label}
        aria-label={label}
        className={cn('text-destructive hover:text-destructive', className)}
        onClick={() => (guard ? guard(() => setOpen(true)) : setOpen(true))}
        {...rest}
      >
        {children ?? <Trash2 className="h-4 w-4" />}
      </Button>
      <AlertDialog open={open} onOpenChange={(next) => { if (!busy) setOpen(next); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={busy} onClick={confirm}>
              {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {confirmText}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </span>
  );
}
