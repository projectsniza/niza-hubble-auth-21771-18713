import { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Lock, Unlock, Shield, AlertTriangle, Eye, ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { deleteRecord } from '@/lib/recordChanges';

interface TimesheetMonthLockProps {
  branchId: string | null;
  organizationId?: string | null;
  monthStart: Date;
  /** The month was locked or unlocked here */
  onChanged?: () => void;
}

interface LockRecord {
  id: string;
  branch_id: string;
  month_start: string;
  locked_by: string;
  lock_message: string | null;
  locked_at: string;
  locker_name?: string;
}

export function TimesheetMonthLock({ branchId, organizationId, monthStart, onChanged }: TimesheetMonthLockProps) {
  const { user } = useAuth();
  const [lockRecord, setLockRecord] = useState<LockRecord | null>(null);
  const [showLockDialog, setShowLockDialog] = useState(false);
  const [lockMessage, setLockMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const [checked, setChecked] = useState(false); // false until we know whether the month is locked
  const checkSeq = useRef(0);

  const [step, setStep] = useState<'form' | 'preview'>('form');

  const isSuperAdmin = user?.role === 'super_admin';
  const canLock = user?.role === 'manager' || isSuperAdmin || user?.role === 'hr';
  const canUnlock = isSuperAdmin;

  const monthStartStr = format(monthStart, 'yyyy-MM-dd');
  const monthEndDate = new Date(monthStart);
  monthEndDate.setMonth(monthEndDate.getMonth() + 1);
  monthEndDate.setDate(monthEndDate.getDate() - 1);
  const periodLabel = `${format(monthStart, 'dd MMM yyyy')} – ${format(monthEndDate, 'dd MMM yyyy')}`;
  // Payroll month name = END month of the cycle (e.g. 21 Apr – 20 May = MAY)
  const payrollMonthLabel = format(monthEndDate, 'MMMM yyyy').toUpperCase();

  useEffect(() => {
    setLockRecord(null);
    setChecked(false);
    if (!branchId) return;
    fetchLock();
  }, [branchId, monthStartStr]);

  const fetchLock = async () => {
    if (!branchId) return;
    const seq = ++checkSeq.current;
    setCheckFailed(false);
    const { data, error } = await supabase
      .from('timesheet_month_locks')
      .select('*')
      .eq('branch_id', branchId)
      .eq('month_start', monthStartStr)
      .maybeSingle();
    if (seq !== checkSeq.current) return; // another branch or month is open now
    if (error) {
      console.error('Month lock could not be checked:', error);
      setCheckFailed(true);
      return;
    }

    if (data) {
      // Fetch locker name
      const { data: profile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', data.locked_by)
        .maybeSingle();
      if (seq !== checkSeq.current) return;
      setLockRecord({ ...data, locker_name: profile?.name || 'Unknown' });
    } else {
      setLockRecord(null);
    }
    setChecked(true);
  };

  const handleLock = async () => {
    if (!branchId || !user?.id) return;
    if (!lockMessage.trim()) {
      toast.error('Please enter a confirmation message before locking');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from('timesheet_month_locks').insert({
        branch_id: branchId,
        organization_id: organizationId || null,
        month_start: monthStartStr,
        locked_by: user.id,
        lock_message: lockMessage.trim(),
      });
      if (error) throw error;
      toast.success('Monthly schedule locked and submitted');
      setShowLockDialog(false);
      setLockMessage('');
      setStep('form');
      fetchLock();
      onChanged?.();
    } catch (err: any) {
      toast.error(err.message || 'Failed to lock');
    } finally {
      setSubmitting(false);
    }
  };

  const openLockDialog = () => {
    setStep('form');
    setLockMessage('');
    setShowLockDialog(true);
  };

  const goToPreview = () => {
    if (!lockMessage.trim()) {
      toast.error('Please enter a message before previewing');
      return;
    }
    setStep('preview');
  };

  const handleUnlock = async () => {
    if (!lockRecord || !isSuperAdmin) return;
    if (!window.confirm(`Unlock ${payrollMonthLabel} for this branch? The store will be able to change its timesheets again.`)) return;
    setSubmitting(true);
    try {
      await deleteRecord('timesheet_month_locks', lockRecord.id);
      toast.success('Monthly schedule unlocked');
      setLockRecord(null);
      onChanged?.();
    } catch (err: any) {
      toast.error(err.message || 'Failed to unlock');
    } finally {
      setSubmitting(false);
    }
  };

  if (branchId && checkFailed) {
    return <Button size="sm" variant="outline" onClick={fetchLock}>Could not check the month lock - try again</Button>;
  }
  if (!branchId || !checked) return null;

  return (
    <>
      {lockRecord ? (
        <Card className="border-amber-300 bg-amber-50/50 dark:bg-amber-950/20">
          <CardContent className="p-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-amber-600" />
              <div>
                <span className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  Locked & Submitted
                </span>
                <span className="text-xs text-amber-600 dark:text-amber-400 ml-2">
                  by {lockRecord.locker_name} on {format(new Date(lockRecord.locked_at), 'dd MMM yyyy HH:mm')}
                </span>
                {lockRecord.lock_message && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 italic">
                    "{lockRecord.lock_message}"
                  </p>
                )}
              </div>
            </div>
            {canUnlock && (
              <Button size="sm" variant="outline" onClick={handleUnlock} disabled={submitting} className="gap-1 border-amber-300 text-amber-700 hover:bg-amber-100">
                <Unlock className="h-3 w-3" />
                Unlock
              </Button>
            )}
          </CardContent>
        </Card>
      ) : canLock ? (
        <Button size="sm" variant="outline" onClick={openLockDialog} className="gap-2">
          <Shield className="h-4 w-4" />
          Lock & Submit Month
        </Button>
      ) : null}

      <Dialog open={showLockDialog} onOpenChange={(open) => { setShowLockDialog(open); if (!open) setStep('form'); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader className="space-y-2">
            <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
              {step === 'form' ? <Lock className="h-6 w-6" /> : <Eye className="h-6 w-6" />}
              {step === 'form' ? (
                <span>Lock Monthly Schedule for <span className="text-primary">{payrollMonthLabel}</span></span>
              ) : (
                <span>Preview & Confirm — {payrollMonthLabel}</span>
              )}
            </DialogTitle>
            <DialogDescription className="text-base">
              Period: <strong>{periodLabel}</strong>
            </DialogDescription>
          </DialogHeader>

          {step === 'form' ? (
            <div className="space-y-4">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
                <div className="text-sm text-amber-800 dark:text-amber-300">
                  Once locked, only a Super Admin can modify or unlock this period. Store accounts will not be able to edit.
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Message <span className="text-destructive">*</span> <span className="text-xs text-muted-foreground font-normal">(required, visible to all)</span></label>
                <Textarea
                  value={lockMessage}
                  onChange={(e) => setLockMessage(e.target.value)}
                  placeholder="e.g., April schedule verified and submitted for payroll"
                  rows={4}
                  className="mt-1"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-muted/50 rounded-lg border space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Payroll Period</p>
                  <p className="text-sm font-medium mt-1">{periodLabel}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Locked By</p>
                  <p className="text-sm font-medium mt-1">{user?.name} ({user?.role})</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Message</p>
                  <p className="text-sm mt-1 italic">"{lockMessage}"</p>
                </div>
              </div>
              <div className="p-3 bg-destructive/5 rounded-lg border border-destructive/20 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-destructive mt-0.5" />
                <div className="text-xs text-destructive">
                  After locking, you will not be able to edit this period. Only a Super Admin can unlock it.
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            {step === 'form' ? (
              <>
                <Button variant="outline" onClick={() => setShowLockDialog(false)}>Cancel</Button>
                <Button onClick={goToPreview} className="gap-2">
                  <Eye className="h-4 w-4" />
                  Preview
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setStep('form')} className="gap-2">
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
                <Button onClick={handleLock} disabled={submitting} className="gap-2 bg-amber-600 hover:bg-amber-700 text-white">
                  <Lock className="h-4 w-4" />
                  {submitting ? 'Locking...' : 'Confirm Lock & Submit'}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
