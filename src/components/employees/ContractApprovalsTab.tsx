import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Search, CheckCircle2, User, Building, Calendar, 
  FileSignature, FileText, Clock, ShieldAlert, Check, ArrowRight,
  AlertTriangle, Trash2, Loader2, Pencil, XCircle, RotateCcw
} from 'lucide-react';
import { toast } from 'sonner';
import EditApprovedContractDialog from '@/components/onboarding/EditApprovedContractDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { usePendingApprovals } from '@/hooks/useEmployees';
import ContractApprovalDialog from '@/components/onboarding/ContractApprovalDialog';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { looksLikeSamePerson, missingContractFields } from '@/lib/onboardingRules';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';

export default function ContractApprovalsTab() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedApproval, setSelectedApproval] = useState<any>(null);
  const [awaitingCount, setAwaitingCount] = useState<number | null>(null);
  const [completedCount, setCompletedCount] = useState<number | null>(null);
  const [resubmittingId, setResubmittingId] = useState<string | null>(null);
  const [approvalToDismiss, setApprovalToDismiss] = useState<any>(null);
  const [dismissing, setDismissing] = useState(false);
  const [editingContract, setEditingContract] = useState<any>(null);
  const [rejected, setRejected] = useState<any[]>([]);
  
  const { pendingApprovals, isLoading, error: loadError, approveContract, rejectContract, dismissDuplicateApproval, refetch } = usePendingApprovals();

  useEffect(() => {
    fetchStats();
    fetchRejected();
  }, []);

  // Rejected contracts stay visible here (with the reason) until fixed and resubmitted.
  const fetchRejected = async () => {
    const { data, error } = await supabase
      .from('contract_approvals')
      .select('*, employee:employees(*, organization:organizations(*), branch:branches(*))')
      .eq('status', 'rejected')
      .order('approved_at', { ascending: false });
    if (error) {
      toast.error('Could not load rejected contracts: ' + error.message);
      return;
    }
    setRejected(data || []);
  };

  const handleResubmit = async (approval: any) => {
    const missing = missingContractFields(approval.contract_content);
    if (missing.length > 0) {
      toast.error(`Use "Fix" to fill in first: ${missing.join(', ')}`);
      return;
    }
    setResubmittingId(approval.id);
    try {
      await updateRecord('contract_approvals', approval.id,
        { status: 'pending', rejection_reason: null, submitted_at: new Date().toISOString(), approved_by: null, approved_at: null },
        { status: 'rejected' });
      const { error: stepError } = await supabase.from('employee_onboarding')
        .update({ contract_submitted_for_approval: true }).eq('employee_id', approval.employee_id);
      // Someone already working keeps their status
      const { error: statusError } = await supabase.from('employees')
        .update({ status: 'awaiting_approval' }).eq('id', approval.employee_id).in('status', ['pending', 'onboarding']);
      if (stepError || statusError) throw stepError || statusError;
      toast.success('Contract is back in the pending list');
    } catch (error) {
      toast.error('Could not resubmit: ' + changeErrorMessage(error, 'please try again'));
    } finally {
      setResubmittingId(null);
      fetchRejected();
      refetch?.();
    }
  };

  const fetchStats = async () => {
    const approved = () => supabase
      .from('contract_approvals')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'approved');
    const [awaiting, completed] = await Promise.all([
      approved().is('signed_contract_path', null),
      approved().not('signed_contract_path', 'is', null),
    ]);
    if (awaiting.error || completed.error) console.error('Error fetching approval stats:', awaiting.error || completed.error);
    // A dash, not 0, when a number is not known
    setAwaitingCount(awaiting.error ? null : awaiting.count ?? 0);
    setCompletedCount(completed.error ? null : completed.count ?? 0);
  };

  const handleApprove = async (signature: string, signatureType: string, signatureDate: string, employerName: string) => {
    if (selectedApproval) {
      const { error } = await approveContract(selectedApproval.id, signature, signatureType, signatureDate, employerName);
      if (error) return; // keep the dialog open so nothing typed is lost
      setSelectedApproval(null);
      fetchStats();
      refetch?.();
    }
  };

  const handleReject = async (reason: string) => {
    if (selectedApproval) {
      const { error } = await rejectContract(selectedApproval.id, reason);
      if (error) return;
      setSelectedApproval(null);
      fetchStats();
      fetchRejected();
      refetch?.();
    }
  };

  const handleDismissDuplicate = async () => {
    if (!approvalToDismiss) return;
    setDismissing(true);
    try {
      if (approvalToDismiss.status === 'rejected') {
        await deleteRecord('contract_approvals', approvalToDismiss.id, { status: 'rejected' });
        toast.success('Rejected contract deleted');
        fetchRejected();
      } else {
        const { success } = await dismissDuplicateApproval(approvalToDismiss.id);
        if (!success) return; // keep the question open; the reason is on screen
      }
      setApprovalToDismiss(null);
      fetchStats();
    } catch (error) {
      toast.error(changeErrorMessage(error, 'Could not delete this contract'));
    } finally {
      setDismissing(false);
    }
  };

  const duplicateApprovalIds = useMemo(() => {
    const ids = new Set<string>();
    pendingApprovals.forEach((a, i) => pendingApprovals.slice(i + 1).forEach(b => {
      if (looksLikeSamePerson(a.employee, b.employee)) {
        ids.add(a.id);
        ids.add(b.id);
      }
    }));
    return ids;
  }, [pendingApprovals]);

  const filteredApprovals = pendingApprovals.filter(approval => {
    const employee = approval.employee;
    if (!employee) return false;
    const fullName = `${employee.first_name} ${employee.last_name}`.toLowerCase();
    return fullName.includes(searchQuery.trim().toLowerCase());
  });

  // Only Super Admin can see this tab
  if (user?.role !== 'super_admin') {
    return (
      <Card className="p-12 text-center border">
        <ShieldAlert className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-50" />
        <h3 className="text-lg font-semibold mb-1">Access Restricted</h3>
        <p className="text-sm text-muted-foreground">Only Super Administrator accounts have authorization to review and sign contracts.</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <NizaLoaderInline />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stat Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 border shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Pending Review</p>
              <p className="text-2xl font-bold mt-1 text-foreground">{pendingApprovals.length}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </Card>
        <Card className="p-5 border shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Approved & Awaiting Upload</p>
              <p className="text-2xl font-bold mt-1 text-foreground">{awaitingCount ?? '-'}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600">
              <FileSignature className="h-5 w-5" />
            </div>
          </div>
        </Card>
        <Card className="p-5 border shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Fully Executed</p>
              <p className="text-2xl font-bold mt-1 text-foreground">{completedCount ?? '-'}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Search Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search candidate name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* Approvals List */}
      {loadError ? (
        <Card className="p-12 text-center border space-y-3" role="alert">
          <p className="text-sm font-semibold">Contracts waiting for approval could not be loaded</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
        </Card>
      ) : filteredApprovals.length === 0 && searchQuery.trim() ? (
        <Card className="p-12 text-center border text-sm text-muted-foreground">No contract waiting for approval matches "{searchQuery.trim()}"</Card>
      ) : filteredApprovals.length === 0 ? (
        <Card className="p-12 text-center border">
          <Check className="h-10 w-10 mx-auto text-emerald-600 mb-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-full p-2" />
          <h3 className="text-base font-semibold mb-1">All Approvals Clear</h3>
          <p className="text-xs text-muted-foreground">There are currently no employment contracts pending Super Admin signature.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredApprovals.map((approval) => {
            const employee = approval.employee;
            if (!employee) return null;
            const isDuplicate = duplicateApprovalIds.has(approval.id);
            
            return (
              <Card 
                key={approval.id} 
                className={`p-5 border transition-all ${
                  isDuplicate 
                    ? 'border-amber-400/60 bg-amber-500/[0.02] hover:border-amber-500/80' 
                    : 'hover:shadow-xs'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <div className={`h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 font-semibold text-sm ${
                        isDuplicate ? 'bg-amber-500/20 text-amber-700' : 'bg-primary/10 text-primary'
                      }`}>
                        {employee.first_name?.[0] || ''}{employee.last_name?.[0] || 'E'}
                      </div>
                      <div className="truncate">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-sm text-foreground truncate">
                            {employee.first_name ? `${employee.first_name} ` : ''}{employee.last_name}
                          </h3>
                          {isDuplicate && (
                            <Badge variant="outline" className="text-[10px] bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-400 gap-1 font-semibold">
                              <AlertTriangle className="h-3 w-3 text-amber-600 shrink-0" />
                              Possible Duplicate
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-300">
                            Awaiting Admin Signature
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{employee.job_title || 'Unassigned Role'}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-muted-foreground pt-1">
                      <div className="flex items-center gap-1.5 truncate">
                        <Building className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="truncate">{employee.organization?.name} • {employee.branch?.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 flex-shrink-0" />
                        <span>Submitted {new Date(approval.submitted_at).toLocaleDateString('en-GB')}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="truncate">{approval.contract_file_name || 'Standard Employment Contract'}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isDuplicate && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive gap-1 px-2.5"
                        onClick={() => setApprovalToDismiss(approval)}
                        title="Dismiss duplicate approval"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Dismiss</span>
                      </Button>
                    )}
                    <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => setEditingContract(approval)}>
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Button>
                    <Button onClick={() => setSelectedApproval(approval)} size="sm" className="h-8 text-xs gap-1.5">
                      <span>Review & Sign</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {rejected.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2"><XCircle className="h-4 w-4 text-destructive" /> Rejected contracts ({rejected.length})</h3>
          {rejected.map((r) => (
            <Card key={r.id} className="p-4 border border-destructive/30">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sm">{r.employee?.first_name} {r.employee?.last_name}</p>
                  <p className="text-xs text-muted-foreground">{r.employee?.organization?.name} • {r.employee?.branch?.name}</p>
                  <p className="text-xs mt-1"><span className="font-medium">Reason:</span> {r.rejection_reason || 'No reason recorded'}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => setEditingContract(r)}>
                    <Pencil className="h-3.5 w-3.5" /> Fix
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 text-xs text-destructive hover:bg-destructive/10" onClick={() => setApprovalToDismiss(r)} aria-label="Delete rejected contract">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" className="h-8 text-xs gap-1.5" disabled={resubmittingId === r.id} onClick={() => handleResubmit(r)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Resubmit
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <EditApprovedContractDialog
        open={!!editingContract}
        onOpenChange={(open) => !open && setEditingContract(null)}
        contract={editingContract}
        onSaved={() => { refetch?.(); fetchRejected(); fetchStats(); }}
      />

      <ContractApprovalDialog
        open={!!selectedApproval}
        onOpenChange={() => setSelectedApproval(null)}
        approval={selectedApproval}
        onApprove={handleApprove}
        onReject={handleReject}
      />

      {/* Dismiss Duplicate Submission Dialog */}
      <AlertDialog open={!!approvalToDismiss} onOpenChange={(open) => !open && setApprovalToDismiss(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              <AlertDialogTitle>{approvalToDismiss?.status === 'rejected' ? 'Delete Rejected Contract?' : 'Dismiss Duplicate Submission?'}</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="space-y-2 pt-1 text-left text-xs">
              <p className="text-foreground font-medium">
                Are you sure you want to {approvalToDismiss?.status === 'rejected' ? 'delete the rejected contract' : 'dismiss this contract approval submission'} for{' '}
                <strong>
                  {approvalToDismiss?.employee?.first_name ? `${approvalToDismiss.employee.first_name} ` : ''}
                  {approvalToDismiss?.employee?.last_name || 'Employee'}
                </strong>
                ?
              </p>
              <p className="text-muted-foreground">
                This contract is deleted for good. The employee's profile, forms and other contracts are not affected.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={dismissing} onClick={() => setApprovalToDismiss(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={dismissing}
              className="bg-destructive hover:bg-destructive/90 text-white font-medium"
              onClick={(e) => { e.preventDefault(); handleDismissDuplicate(); }}
            >
              {dismissing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Please wait...
                </>
              ) : (
                approvalToDismiss?.status === 'rejected' ? 'Yes, Delete' : 'Yes, Dismiss Duplicate'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}