import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  FileSignature,
  FileCheck,
  Upload,
  ArrowRight,
  User,
  Building,
  Calendar,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Download,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  X,
  Trash2,
  Loader2,
} from 'lucide-react';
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
import { format } from 'date-fns';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { buildCompleteContractPdf } from '@/lib/onboardingPdfs';
import ContractApprovalDialog from '@/components/onboarding/ContractApprovalDialog';
import { employeeHasLeft } from '@/lib/employeeLeft';
import PostApprovalOnboarding from '@/components/onboarding/PostApprovalOnboarding';

interface PendingApprovalItem {
  id: string;
  employee_id: string;
  status: string;
  submitted_at: string | null;
  contract_content: any;
  employee: {
    id: string;
    first_name: string;
    last_name: string;
    job_title: string | null;
    status: string;
    organization?: { name: string } | null;
    branch?: { name: string } | null;
  } | null;
  documents?: any[];
}

interface ApprovedContractItem {
  id: string;
  employee_id: string;
  status: string;
  approved_at: string | null;
  signed_contract_path: string | null;
  employer_signed_date: string | null;
  contract_content: any;
  employee: {
    id: string;
    first_name: string;
    last_name: string;
    job_title: string | null;
    status: string;
    organization_id?: string;
    branch_id?: string;
    organization?: { name: string } | null;
    branch?: { name: string } | null;
  } | null;
}

export default function ContractWorkflowPopup() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isSuperAdmin = user?.role === 'super_admin';
  const isHR = user?.role === 'hr';
  const isManager = user?.role === 'manager';
  const canAccessApprovedContracts = isSuperAdmin || isHR || isManager;

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'approvals' | 'approved'>('approvals');
  const [loading, setLoading] = useState(true);

  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalItem[]>([]);
  const [approvedContracts, setApprovedContracts] = useState<ApprovedContractItem[]>([]);

  // Selected approval for Super Admin review dialog
  const [selectedApprovalForSign, setSelectedApprovalForSign] = useState<any>(null);
  const [openingApprovalId, setOpeningApprovalId] = useState<string | null>(null);

  // The list above only loads a few fields. Before signing, load the full record and the employee's
  // documents (same as the Contract Approvals tab) so email, phone, address and documents show.
  const openApprovalForSign = async (item: any) => {
    setOpeningApprovalId(item.id);
    try {
      const { data: full, error } = await supabase
        .from('contract_approvals')
        .select('*, employee:employees!contract_approvals_employee_id_fkey(*, organization:organizations(*), branch:branches(*))')
        .eq('id', item.id)
        .maybeSingle();
      if (error) throw error;
      if (!full) throw new Error('This contract is no longer waiting for approval.');
      const employeeId = (full as any).employee?.id || item.employee_id;
      const { data: docs, error: docError } = await supabase
        .from('documents')
        .select('*')
        .eq('employee_id', employeeId)
        .order('created_at', { ascending: false });
      if (docError) throw docError;
      setSelectedApprovalForSign({ ...full, documents: docs || [] });
    } catch (err: any) {
      toast.error(err?.message || 'Could not open the contract');
    } finally {
      setOpeningApprovalId(null);
    }
  };

  // Redundant/duplicate approval item pending dismissal
  const [approvalToDismiss, setApprovalToDismiss] = useState<PendingApprovalItem | null>(null);
  const [dismissing, setDismissing] = useState(false);

  // Detect duplicate candidates in pending approvals list
  const duplicateApprovalIds = useMemo(() => {
    const ids = new Set<string>();
    for (let i = 0; i < pendingApprovals.length; i++) {
      for (let j = i + 1; j < pendingApprovals.length; j++) {
        const a = pendingApprovals[i];
        const b = pendingApprovals[j];
        const aFirst = (a.employee?.first_name || '').trim().toLowerCase();
        const aLast = (a.employee?.last_name || '').trim().toLowerCase();
        const bFirst = (b.employee?.first_name || '').trim().toLowerCase();
        const bLast = (b.employee?.last_name || '').trim().toLowerCase();

        const exactNameMatch = aFirst && bFirst && aFirst === bFirst && aLast && bLast && aLast === bLast;
        const matchingLastNameAndBranch = Boolean(
          aLast && bLast && aLast === bLast && 
          a.employee?.branch?.name && b.employee?.branch?.name && 
          a.employee.branch.name === b.employee.branch.name
        );
        const nameContained = Boolean(
          (aLast.includes(bLast) || bLast.includes(aLast)) &&
          a.employee?.branch?.name && b.employee?.branch?.name &&
          a.employee.branch.name === b.employee.branch.name
        );

        if (exactNameMatch || matchingLastNameAndBranch || nameContained) {
          ids.add(a.id);
          ids.add(b.id);
        }
      }
    }
    return ids;
  }, [pendingApprovals]);

  const handleDismissDuplicate = async () => {
    if (!approvalToDismiss) return;
    setDismissing(true);
    try {
      const { error } = await supabase
        .from('contract_approvals')
        .delete()
        .eq('id', approvalToDismiss.id);

      if (error) throw error;

      setPendingApprovals(prev => prev.filter(item => item.id !== approvalToDismiss.id));
      toast.success('Duplicate approval submission dismissed.');
      setApprovalToDismiss(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to dismiss approval');
    } finally {
      setDismissing(false);
    }
  };

  // Selected employee for embedded 3-stage activation view
  const [activeActivationEmployeeId, setActiveActivationEmployeeId] = useState<string | null>(null);

  const dismissKey = `contract-workflow-remind-later-${user?.id || 'anon'}`;

  // Session dismissal state with sessionStorage persistence
  const [isDismissed, setIsDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(`contract-workflow-remind-later-${user?.id || 'anon'}`) === 'true';
    } catch {
      return false;
    }
  });

  const handleRemindLater = useCallback(() => {
    try {
      sessionStorage.setItem(dismissKey, 'true');
    } catch {}
    setIsDismissed(true);
    setIsOpen(false);
    setActiveActivationEmployeeId(null);
  }, [dismissKey]);

  // 1. Fetch pending contract approvals (Super Admin alone)
  const fetchPendingApprovals = useCallback(async () => {
    if (!isSuperAdmin) {
      setPendingApprovals([]);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('contract_approvals')
        .select(`
          id,
          employee_id,
          status,
          submitted_at,
          contract_content,
          employee:employees!contract_approvals_employee_id_fkey(
            id,
            first_name,
            last_name,
            job_title,
            status,
            organization:organizations(name),
            branch:branches(name)
          )
        `)
        .eq('status', 'pending')
        .order('submitted_at', { ascending: false });

      if (error) throw error;
      setPendingApprovals((data as any[]) || []);
    } catch (err) {
      console.error('Error fetching pending approvals for popup:', err);
    }
  }, [isSuperAdmin]);

  // 2. Fetch approved contracts awaiting final physical upload & activation
  const fetchApprovedContracts = useCallback(async () => {
    if (!canAccessApprovedContracts) {
      setApprovedContracts([]);
      return;
    }

    try {
      let query = supabase
        .from('contract_approvals')
        .select(`
          id,
          employee_id,
          status,
          approved_at,
          signed_contract_path,
          employer_signed_date,
          contract_content,
          employee:employees!contract_approvals_employee_id_fkey(
            id,
            first_name,
            last_name,
            job_title,
            status,
            deactivation_reason,
            leaving_date,
            organization_id,
            branch_id,
            organization:organizations(name),
            branch:branches(name)
          )
        `)
        .eq('status', 'approved')
        .order('approved_at', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;

      // Filter for contracts where 3-stage activation is NOT complete (employee status !== 'active')
      let list = ((data as any[]) || []).filter(item => {
        const emp = item.employee;
        if (!emp) return false;
        // Scope restrictions for HR and Manager
        if (isManager && user?.branchId && emp.branch_id !== user.branchId) {
          return false;
        }
        if (isHR) {
          if (user?.hrAccessLevel === 'branch' && user?.branchId && emp.branch_id !== user.branchId) {
            return false;
          }
          if (user?.hrAccessLevel === 'organization' && user?.organizationId && emp.organization_id !== user.organizationId) {
            return false;
          }
        }
        // Exclude people who have left; completing their steps would make them active again
        if (employeeHasLeft(emp)) return false;
        // Exclude already active employees (completed all 3 stages)
        return emp.status !== 'active';
      });

      setApprovedContracts(list);
    } catch (err) {
      console.error('Error fetching approved contracts for popup:', err);
    }
  }, [canAccessApprovedContracts, isHR, isManager, isSuperAdmin, user?.branchId, user?.hrAccessLevel, user?.organizationId]);

  // Combined fetch
  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchPendingApprovals(), fetchApprovedContracts()]);
    setLoading(false);
  }, [fetchPendingApprovals, fetchApprovedContracts]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Real-time Postgres subscriptions to keep counts live
  useEffect(() => {
    const channel = supabase
      .channel('contract-workflow-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'contract_approvals' },
        () => {
          refreshAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'employees' },
        () => {
          refreshAll();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshAll]);

  // Decide if popup should automatically open
  const totalPendingApprovals = isSuperAdmin ? pendingApprovals.length : 0;
  const totalApprovedAwaitingActivation = canAccessApprovedContracts ? approvedContracts.length : 0;
  const totalWorkflowActionCount = totalPendingApprovals + totalApprovedAwaitingActivation;

  useEffect(() => {
    if (loading) return;

    let isSnoozed = isDismissed;
    try {
      if (sessionStorage.getItem(dismissKey) === 'true') {
        isSnoozed = true;
      }
    } catch {}

    if (isSnoozed) {
      setIsOpen(false);
      return;
    }

    if (totalWorkflowActionCount > 0) {
      setIsOpen(true);
      // Pick initial active tab based on role and pending counts
      if (isSuperAdmin && totalPendingApprovals > 0) {
        setActiveTab('approvals');
      } else if (totalApprovedAwaitingActivation > 0) {
        setActiveTab('approved');
      }
    } else {
      // Automatically close if all items completed!
      setIsOpen(false);
      setActiveActivationEmployeeId(null);
    }
  }, [loading, totalWorkflowActionCount, isDismissed, isSuperAdmin, totalPendingApprovals, totalApprovedAwaitingActivation, dismissKey]);

  // Handle Super Admin Approving a Contract
  const handleApproveContract = async (
    signature: string,
    signatureType: string,
    signatureDate: string,
    employerName: string
  ) => {
    if (!selectedApprovalForSign) return;

    try {
      const { error } = await supabase.rpc('approve_contract', {
        p_approval_id: selectedApprovalForSign.id,
        p_signature: signature,
        p_signature_type: signatureType,
        p_signature_date: signatureDate,
        p_employer_name: employerName || null,
      });
      if (error) throw error;

      toast.success('Contract approved and signed successfully!');
      setSelectedApprovalForSign(null);
      await refreshAll();
    } catch (err: any) {
      toast.error('Failed to approve contract: ' + (err.message || 'Unknown error'));
    }
  };

  // Handle Super Admin Rejecting a Contract
  const handleRejectContract = async (reason: string) => {
    if (!selectedApprovalForSign) return;

    try {
      const { error } = await supabase.rpc('reject_contract', {
        p_approval_id: selectedApprovalForSign.id,
        p_reason: reason,
      });
      if (error) throw error;
      toast.success('Contract rejected');
      setSelectedApprovalForSign(null);
      await refreshAll();
    } catch (err: any) {
      toast.error('Failed to reject contract: ' + (err.message || 'Unknown error'));
    }
  };

  // Download Approved Contract PDF
  const handleDownloadApprovedContract = async (contract: ApprovedContractItem) => {
    try {
      const doc = await buildCompleteContractPdf({
        contractData: contract.contract_content || {},
        employeeData: contract.employee || {},
        organizationData: contract.employee?.organization || {},
        branchData: contract.employee?.branch || {},
        approvalData: contract || {},
      });
      const empName = `${contract.employee?.first_name || ''}_${contract.employee?.last_name || ''}`.trim().replace(/\s+/g, '_') || 'Employee';
      doc.save(`Approved_Employment_Contract_${empName}.pdf`);
      toast.success('Approved contract PDF downloaded');
    } catch (e: any) {
      toast.error('Failed to download contract PDF: ' + (e.message || 'Unknown error'));
    }
  };

  // If user is a regular employee with no elevated onboarding duties, render nothing
  if (!canAccessApprovedContracts) {
    return null;
  }

  // Helper to determine stage details for approved contracts
  const getStageInfo = (contract: ApprovedContractItem) => {
    if (!contract.signed_contract_path) {
      return {
        stage: 1,
        title: 'Stage 1 of 3: Upload Physical Signed Contract',
        badge: 'Stage 1 of 3',
        description: 'Approved by Super Admin. Wet-signature PDF scan pending upload.',
      };
    }
    return {
      stage: 2,
      title: 'Stage 2 & 3: Mandatory Documents & Activation',
      badge: 'Stage 2 & 3 of 3',
      description: 'Physical signed documents and final profile activation in progress.',
    };
  };

  return (
    <>
      {/* Main Executive Workflow Popup Modal */}
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            handleRemindLater();
          } else {
            setIsOpen(true);
          }
        }}
      >
        <DialogContent className="max-w-4xl lg:max-w-5xl w-[95vw] p-0 gap-0 overflow-hidden border border-border shadow-2xl rounded-2xl bg-background max-h-[90vh] flex flex-col">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white p-5 sm:p-6 border-b border-white/10 shrink-0 relative z-10 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                    <FileSignature className="h-4 w-4" />
                  </div>
                  <DialogTitle className="text-xl font-bold tracking-tight text-white">
                    {activeActivationEmployeeId
                      ? 'Final Physical Upload & Activation'
                      : 'Onboarding Action Required'}
                  </DialogTitle>
                </div>
                <DialogDescription className="text-slate-300 text-xs mt-1">
                  {activeActivationEmployeeId
                    ? 'Complete the 3-stage post-approval onboarding process to activate profile.'
                    : 'Action items pending review and completion. This notification remains active until all steps are finalized.'}
                </DialogDescription>
              </div>

              {/* Status Badges */}
              {!activeActivationEmployeeId && (
                <div className="flex items-center gap-2">
                  {isSuperAdmin && totalPendingApprovals > 0 && (
                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-xs px-2.5 py-1">
                      {totalPendingApprovals} Pending Approvals
                    </Badge>
                  )}
                  {totalApprovedAwaitingActivation > 0 && (
                    <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-xs px-2.5 py-1">
                      {totalApprovedAwaitingActivation} Final Activations
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Body Section */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-background space-y-4">
            {/* If user clicked to continue 3-stage activation on a specific employee */}
            {activeActivationEmployeeId ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2 text-xs"
                    onClick={() => {
                      setActiveActivationEmployeeId(null);
                      refreshAll();
                    }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Action List
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => {
                      setIsOpen(false);
                      navigate(`/dashboard/onboarding?employeeId=${activeActivationEmployeeId}&tab=contracts`);
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Full Page
                  </Button>
                </div>

                <PostApprovalOnboarding
                  employeeId={activeActivationEmployeeId}
                  onBack={async () => {
                    setActiveActivationEmployeeId(null);
                    await refreshAll();
                  }}
                />
              </div>
            ) : (
              <div className="space-y-5">
                {/* Tabs selection: Only Super Admin sees 'approvals' tab */}
                {isSuperAdmin && (
                  <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)}>
                    <TabsList className="grid grid-cols-2 w-full p-1 bg-muted/60 rounded-xl">
                      <TabsTrigger value="approvals" className="gap-2 text-xs rounded-lg font-medium">
                        <FileSignature className="h-3.5 w-3.5" />
                        Contract Approvals
                        {totalPendingApprovals > 0 && (
                          <Badge variant="destructive" className="ml-1 h-5 min-w-[20px] px-1 text-[10px]">
                            {totalPendingApprovals}
                          </Badge>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="approved" className="gap-2 text-xs rounded-lg font-medium">
                        <FileCheck className="h-3.5 w-3.5" />
                        Approved Contracts
                        {totalApprovedAwaitingActivation > 0 && (
                          <Badge className="ml-1 h-5 min-w-[20px] px-1 text-[10px] bg-emerald-600 text-white">
                            {totalApprovedAwaitingActivation}
                          </Badge>
                        )}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                )}

                {/* ========================================================================= */}
                {/* SECTION 1: CONTRACT APPROVALS (SUPER ADMIN ALONE)                         */}
                {/* ========================================================================= */}
                {(isSuperAdmin && activeTab === 'approvals') && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                          <span>Super Admin Approval Required</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            ({totalPendingApprovals} awaiting your signature)
                          </span>
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Only Super Administrators have authorization to review, amend, and sign employment contracts.
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs gap-1.5 h-8"
                        onClick={() => {
                          setIsOpen(false);
                          navigate('/dashboard/employees?tab=approvals');
                        }}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Approvals Hub
                      </Button>
                    </div>

                    {pendingApprovals.length === 0 ? (
                      <Card className="p-8 text-center border-dashed">
                        <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500 mb-2" />
                        <h4 className="text-sm font-semibold">All Contract Approvals Completed!</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          There are currently no contracts waiting for Super Admin review.
                        </p>
                      </Card>
                    ) : (
                      <div className="space-y-3">
                        {pendingApprovals.map((item) => {
                          const emp = item.employee;
                          const isDuplicate = duplicateApprovalIds.has(item.id);
                          return (
                            <Card
                              key={item.id}
                              className={`p-4 sm:p-5 border transition-all rounded-xl bg-card shadow-xs ${
                                isDuplicate 
                                  ? 'border-amber-400/80 bg-amber-500/[0.04] hover:border-amber-500' 
                                  : 'border-border/80 hover:border-primary/50 hover:shadow-md'
                              }`}
                            >
                              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border shadow-2xs ${
                                    isDuplicate ? 'bg-amber-500/20 text-amber-700 border-amber-400/40' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                  }`}>
                                    {(emp?.first_name?.charAt(0) || '').toUpperCase()}{(emp?.last_name?.charAt(0) || 'E').toUpperCase()}
                                  </div>
                                  <div className="space-y-1.5 min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h4 className="text-sm font-bold text-foreground">
                                        {emp?.first_name ? `${emp.first_name} ` : ''}{emp?.last_name}
                                      </h4>
                                      {isDuplicate && (
                                        <Badge variant="outline" className="text-[10px] bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-400 gap-1 font-semibold whitespace-nowrap shrink-0">
                                          <AlertTriangle className="h-3 w-3 text-amber-600 shrink-0" />
                                          Possible Duplicate
                                        </Badge>
                                      )}
                                      <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-400/60 whitespace-nowrap shrink-0">
                                        Awaiting Super Admin Signature
                                      </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground truncate">
                                      <span className="font-medium text-foreground/80">{emp?.job_title || 'Position'}</span>
                                      {(emp?.branch?.name || emp?.organization?.name) && (
                                        <span> • {emp?.branch?.name || emp?.organization?.name}</span>
                                      )}
                                    </p>
                                    <div className="flex items-center gap-3 text-xs text-muted-foreground pt-0.5 flex-wrap">
                                      <span className="flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                        Submitted: {item.submitted_at ? format(new Date(item.submitted_at), 'dd MMM yyyy') : 'Recent'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 self-start lg:self-center flex-wrap sm:flex-nowrap pt-2 lg:pt-0 border-t lg:border-t-0 border-border/50 w-full lg:w-auto justify-end">
                                  {isDuplicate && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-8.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive gap-1 px-2.5 whitespace-nowrap"
                                      onClick={() => setApprovalToDismiss(item)}
                                      title="Dismiss duplicate approval submission"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>Dismiss</span>
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    className="h-8.5 text-xs font-semibold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 whitespace-nowrap shadow-xs"
                                    disabled={openingApprovalId === item.id}
                                    onClick={() => openApprovalForSign(item)}
                                  >
                                    <FileSignature className="h-3.5 w-3.5" />
                                    Review & Sign
                                  </Button>
                                </div>
                              </div>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ========================================================================= */}
                {/* SECTION 2: APPROVED CONTRACTS (FINAL PHYSICAL UPLOAD & ACTIVATION)         */}
                {/* ========================================================================= */}
                {(!isSuperAdmin || activeTab === 'approved') && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                          <span>Final Physical Upload & Activation</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            ({totalApprovedAwaitingActivation} contracts pending)
                          </span>
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Contracts approved by Super Admin. Complete all 3 stages: download contract, obtain physical employee signature, upload signed PDF scans & activate employee.
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs gap-1.5 h-8"
                        onClick={() => {
                          setIsOpen(false);
                          navigate('/dashboard/onboarding?tab=contracts');
                        }}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Approved Contracts Hub
                      </Button>
                    </div>

                    {approvedContracts.length === 0 ? (
                      <Card className="p-8 text-center border-dashed">
                        <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500 mb-2" />
                        <h4 className="text-sm font-semibold">All Physical Uploads & Activations Completed!</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          All approved contracts have completed all 3 stages and all employee profiles are active.
                        </p>
                      </Card>
                    ) : (
                      <div className="space-y-3">
                        {approvedContracts.map((contract) => {
                          const emp = contract.employee;
                          const stageInfo = getStageInfo(contract);

                          return (
                            <Card
                              key={contract.id}
                              className="p-4 sm:p-5 border border-border/80 bg-card hover:border-emerald-500/60 hover:shadow-md transition-all rounded-xl shadow-xs"
                            >
                              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center text-xs shrink-0 mt-0.5 border border-emerald-500/30 shadow-2xs">
                                    {(emp?.first_name?.charAt(0) || '').toUpperCase()}{(emp?.last_name?.charAt(0) || '').toUpperCase()}
                                  </div>
                                  <div className="space-y-1.5 min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h4 className="text-sm font-bold text-foreground">
                                        {emp?.first_name ? `${emp.first_name} ` : ''}{emp?.last_name}
                                      </h4>
                                      <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] px-2 py-0.5 font-semibold whitespace-nowrap shrink-0 shadow-2xs">
                                        Contract Approved
                                      </Badge>
                                      <Badge variant="outline" className="text-[10px] font-medium border-emerald-400 text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 whitespace-nowrap shrink-0">
                                        {stageInfo.badge}
                                      </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground truncate">
                                      <span className="font-medium text-foreground/80">{emp?.job_title || 'Employee'}</span>
                                      {(emp?.branch?.name || emp?.organization?.name) && (
                                        <span> • {emp?.branch?.name || emp?.organization?.name}</span>
                                      )}
                                    </p>
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-0.5">
                                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                      <span className="text-xs text-foreground/75 font-medium truncate">
                                        {stageInfo.title}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 self-start lg:self-center flex-wrap sm:flex-nowrap pt-2 lg:pt-0 border-t lg:border-t-0 border-border/50 w-full lg:w-auto justify-end">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8.5 text-xs gap-1.5 font-medium border-border/80 hover:bg-muted/80 whitespace-nowrap shadow-2xs"
                                    onClick={() => handleDownloadApprovedContract(contract)}
                                    title="Download approved contract PDF to print"
                                  >
                                    <Download className="h-3.5 w-3.5 text-muted-foreground" />
                                    Download PDF
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="h-8.5 text-xs font-semibold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs whitespace-nowrap"
                                    onClick={() => setActiveActivationEmployeeId(contract.employee_id)}
                                  >
                                    <Upload className="h-3.5 w-3.5" />
                                    Final Upload & Activate
                                  </Button>
                                </div>
                              </div>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Bar */}
          <div className="p-4 border-t bg-muted/30 flex items-center justify-between text-xs text-muted-foreground shrink-0">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Compliant with UK Employment Rights Act & Onboarding Governance</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-9 px-4 font-semibold rounded-xl border border-border/80 shadow-xs hover:bg-muted/80 text-foreground gap-2 transition-all cursor-pointer"
              onClick={handleRemindLater}
            >
              <Clock className="h-3.5 w-3.5 text-amber-500" />
              Remind Later
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 3. Embedded Contract Approval & Signature Dialog for Super Admin */}
      {selectedApprovalForSign && (
        <ContractApprovalDialog
          open={!!selectedApprovalForSign}
          onOpenChange={(open) => !open && setSelectedApprovalForSign(null)}
          approval={selectedApprovalForSign}
          onApprove={handleApproveContract}
          onReject={handleRejectContract}
        />
      )}

      {/* 4. Dismiss Duplicate Submission Confirmation Dialog */}
      <AlertDialog open={!!approvalToDismiss} onOpenChange={(open) => !open && setApprovalToDismiss(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              <AlertDialogTitle>Dismiss Duplicate Submission?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="space-y-2 pt-1 text-left text-xs">
              <p className="text-foreground font-medium">
                Are you sure you want to dismiss this contract approval submission for{' '}
                <strong>
                  {approvalToDismiss?.employee?.first_name ? `${approvalToDismiss.employee.first_name} ` : ''}
                  {approvalToDismiss?.employee?.last_name || 'Employee'}
                </strong>
                ?
              </p>
              <p className="text-muted-foreground">
                This will delete the duplicate approval request from your queue. The employee's primary profile and any other active submissions will remain untouched.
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
              onClick={handleDismissDuplicate}
            >
              {dismissing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Dismissing...
                </>
              ) : (
                'Yes, Dismiss Duplicate'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

