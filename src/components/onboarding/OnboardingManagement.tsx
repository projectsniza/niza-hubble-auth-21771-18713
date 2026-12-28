import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building, CheckCircle2, Loader2, Plus, RefreshCw, Search, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEmployees, type Employee } from '@/hooks/useEmployees';
import { withdrawContract } from '@/lib/employeeRemoval';
import { contractStage, ONBOARDING_STEP_NAMES } from '@/lib/onboardingRules';
import { changeErrorMessage } from '@/lib/recordChanges';

const ONBOARDING_STATUSES = ['pending', 'onboarding', 'awaiting_approval', 'awaiting_signature'];
// Position of each form in ONBOARDING_STEP_NAMES, for forms switched off in Onboarding Settings
const SWITCHABLE_FORMS: Record<string, number> = { application: 1, checklist: 2, bank_details: 3 };

const fullName = (e: Employee) => `${e.first_name || ''} ${e.last_name || ''}`.trim();
const newestRejection = (e: Employee) =>
  [...(e.contract_approval || [])].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0]?.rejection_reason;

/** Everyone who has started onboarding and has no approved contract yet, with what can be done next. */
export default function OnboardingManagement({ showHeader = true }: { showHeader?: boolean }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [stepNames, setStepNames] = useState(ONBOARDING_STEP_NAMES);
  const [toDelete, setToDelete] = useState<Employee | null>(null);
  const [toWithdraw, setToWithdraw] = useState<Employee | null>(null);
  const [busy, setBusy] = useState(false);

  const filters = useMemo(() => {
    const f: NonNullable<Parameters<typeof useEmployees>[0]> = { statuses: ONBOARDING_STATUSES };
    if (user?.role === 'manager') {
      f.branchId = user.branchId;
    } else if (user?.role === 'hr') {
      if (user.branchIds?.length) f.branchIds = user.branchIds;
      else if (user.hrAccessLevel === 'branch') f.branchId = user.branchId;
      else if (user.hrAccessLevel === 'organization') f.organizationId = user.organizationId;
    }
    return f;
  }, [user]);

  const { employees, isLoading, error, fetchEmployees, deleteEmployee } = useEmployees(filters);

  useEffect(() => {
    supabase.from('onboarding_form_settings').select('form_type, enabled').then(({ data }) => {
      const off = (data || []).filter(s => s.enabled === false).map(s => SWITCHABLE_FORMS[s.form_type]);
      setStepNames(ONBOARDING_STEP_NAMES.filter((_, index) => !off.includes(index)));
    });
  }, []);

  const inProgress = employees.filter(e => {
    // Approved contracts continue under Approved Contracts
    if (contractStage(e.contract_approval) === 'approved') return false;
    // Added (for example by bulk upload) but onboarding not started
    return e.status !== 'pending' || (e.onboarding?.[0]?.current_step || 1) > 1 || contractStage(e.contract_approval) !== 'none';
  });
  const query = searchQuery.trim().toLowerCase();
  const visible = inProgress.filter(e => `${fullName(e)} ${e.email || ''}`.toLowerCase().includes(query));

  const handleDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    const { error: failed } = await deleteEmployee(toDelete.id);
    setBusy(false);
    if (failed) return; // the reason is already on screen; keep the question open
    setToDelete(null);
    fetchEmployees(true);
  };

  const handleWithdraw = async () => {
    if (!toWithdraw) return;
    setBusy(true);
    try {
      await withdrawContract(toWithdraw.id);
      toast.success('The contract is back with you. Change it and send it again.');
      navigate(`/dashboard/onboarding/${toWithdraw.id}`);
    } catch (err) {
      toast.error(changeErrorMessage(err, 'Could not take the contract back'));
      fetchEmployees(true);
    } finally {
      setBusy(false);
      setToWithdraw(null);
    }
  };

  if (isLoading && employees.length === 0) {
    return <div className="flex items-center justify-center py-12"><NizaLoaderInline /></div>;
  }

  return (
    <div className="space-y-6">
      {showHeader && (
        <div className="flex flex-wrap gap-3 justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold mb-1">Onboarding in Progress</h2>
            <p className="text-muted-foreground">Continue the onboarding process for new employees</p>
          </div>
          <Button onClick={() => navigate('/dashboard/add-employee')}>
            <Plus className="h-4 w-4 mr-2" />
            Start New Onboarding
          </Button>
        </div>
      )}

      {error && (
        <Card className="p-6 flex flex-wrap items-center justify-between gap-3 border-destructive/40" role="alert">
          <p className="text-sm flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-destructive" />
            The onboarding list could not be loaded, so it may be incomplete.
          </p>
          <Button size="sm" variant="outline" onClick={() => fetchEmployees(true)}>
            <RefreshCw className="h-4 w-4 mr-1.5" />Try again
          </Button>
        </Card>
      )}

      {inProgress.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      )}

      {visible.length === 0 && !error && (
        <Card className="p-12 text-center">
          {query ? (
            <p className="text-muted-foreground">Nobody in onboarding matches "{searchQuery.trim()}"</p>
          ) : (
            <>
              <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-4" />
              <h3 className="text-lg font-semibold mb-2">No pending onboarding</h3>
              <p className="text-muted-foreground">People with an approved contract are under Approved Contracts</p>
            </>
          )}
        </Card>
      )}

      <div className="grid gap-3">
        {visible.map((employee) => {
          const stage = contractStage(employee.contract_approval);
          const step = Math.min(Math.max(employee.onboarding?.[0]?.current_step || 1, 1), stepNames.length);
          const progress = stage === 'pending' ? 100 : ((step - 1) / stepNames.length) * 100;

          return (
            <Card key={employee.id} className="p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <Avatar className="h-11 w-11">
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {`${employee.first_name?.charAt(0) || ''}${employee.last_name?.charAt(0) || ''}`.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <h3 className="font-semibold truncate">{fullName(employee)}</h3>
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground truncate">
                      <Building className="h-3.5 w-3.5 shrink-0" />
                      {employee.branch?.name || 'No branch'} • {employee.job_title || 'No title'}
                    </p>
                    {stage === 'rejected' && (
                      <p className="text-xs mt-1 text-destructive">
                        <span className="font-medium">Reason:</span> {newestRejection(employee) || 'No reason recorded'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-52 space-y-1.5">
                    {stage === 'pending' ? (
                      <Badge variant="secondary" className="bg-amber-500/10 text-amber-600">Waiting for Super Admin approval</Badge>
                    ) : stage === 'rejected' ? (
                      <Badge variant="destructive">Contract sent back</Badge>
                    ) : (
                      <p className="text-xs text-muted-foreground">Step {step} of {stepNames.length}: {stepNames[step - 1]}</p>
                    )}
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                  {stage === 'pending' ? (
                    <Button size="sm" variant="outline" onClick={() => setToWithdraw(employee)}>
                      <Undo2 className="h-4 w-4 mr-1.5" />Take back to edit
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => navigate(`/dashboard/onboarding/${employee.id}`)}>
                      {stage === 'rejected' ? 'Fix and resend' : 'Continue'} <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="text-destructive hover:bg-destructive/10"
                    onClick={() => setToDelete(employee)} aria-label={`Delete ${fullName(employee)}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && !busy && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete && fullName(toDelete)}?</AlertDialogTitle>
            <AlertDialogDescription>
              Their details, onboarding forms and unsigned contract are deleted for good. Uploaded documents stay in Company
              Documents. Someone who already has timesheets is deactivated instead, so their history is kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); handleDelete(); }} className="bg-destructive text-destructive-foreground">
              {busy && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toWithdraw} onOpenChange={(open) => !open && !busy && setToWithdraw(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Take back the contract for {toWithdraw && fullName(toWithdraw)}?</AlertDialogTitle>
            <AlertDialogDescription>
              It leaves the Super Admin's approval list and opens for editing. Submit it again when it is ready.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); handleWithdraw(); }}>
              {busy && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}Take back to edit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
