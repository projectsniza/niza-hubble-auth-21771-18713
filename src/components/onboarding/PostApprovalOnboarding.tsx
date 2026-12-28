import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowLeft, ArrowRight, Check, Upload, FileSignature, 
  FilePen, CheckCircle2, Download, Eye, FileText, AlertCircle, 
  Printer, ShieldCheck, CheckCircle, Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  buildApplicationFormPdf,
  buildStarterChecklistPdf,
  buildBankDetailsPdf,
  buildCompleteContractPdf,
} from '@/lib/onboardingPdfs';
import {
  getOrCreateEmployeeFolder,
  ensureEmployeeDocuments,
} from '@/lib/ensureEmployeeDocuments';
import { employeeHasLeft } from '@/lib/employeeLeft';
import FormLoadNotice from '@/components/onboarding/FormLoadNotice';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { documentIdsForFile, openStoredFile, saveEmployeeDocument } from '@/lib/employeeDocuments';
import { blankFormData, type OnboardingFormType } from '@/lib/onboardingRules';
import { changeErrorMessage, updateRecord } from '@/lib/recordChanges';
import { moveToRecycleBin } from '@/lib/recycleBin';

interface PostApprovalOnboardingProps {
  employeeId: string;
  onBack: () => void;
}

interface SignedDocRequirement {
  id: string;
  name: string;
  description: string | null;
  is_mandatory: boolean;
}

interface SignedDocUpload {
  requirement_id: string;
  file: File | null;
  uploaded: boolean;
  file_name?: string;
  file_path?: string;
}

export default function PostApprovalOnboarding({ employeeId, onBack }: PostApprovalOnboardingProps) {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [employee, setEmployee] = useState<any>(null);
  const [contractApproval, setContractApproval] = useState<any>(null);
  const [signedContractFile, setSignedContractFile] = useState<File | null>(null);
  const [existingSignedContract, setExistingSignedContract] = useState<{ path: string; name: string } | null>(null);
  const [signedDocRequirements, setSignedDocRequirements] = useState<SignedDocRequirement[]>([]);
  const [signedDocUploads, setSignedDocUploads] = useState<SignedDocUpload[]>([]);
  const [hasSignedDocs, setHasSignedDocs] = useState(false);
  const [formResponses, setFormResponses] = useState<Record<string, any>>({});
  const [downloadingForm, setDownloadingForm] = useState<string | null>(null);
  const [downloadingContract, setDownloadingContract] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [docUploadProgress, setDocUploadProgress] = useState<Record<string, number>>({});
  // Nothing can be uploaded or activated until the contract and the list of required papers are read
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  // 'contract', or the id of the signed paper being removed
  const [removing, setRemoving] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  // Only a Super Admin may delete documents (the database refuses everyone else)
  const canRemove = user?.role === 'super_admin';

  useEffect(() => {
    loadAll();
  }, [employeeId]);

  const getFilledFormForRequirement = (reqName: string): { type: OnboardingFormType; data: any } | null => {
    const n = reqName.toLowerCase();
    const type: OnboardingFormType | null = n.includes('application') ? 'application_form'
      : n.includes('starter') || n.includes('checklist') ? 'starter_checklist'
      : n.includes('bank') ? 'bank_details'
      : null;
    if (!type) return null;
    // A form nobody filled in prints with its questions and declaration blank, to be completed by hand
    return { type, data: formResponses[type] || blankFormData(type, employee, formResponses['application_form']) };
  };

  const handleDownloadFilledForm = async (req: SignedDocRequirement) => {
    const filled = getFilledFormForRequirement(req.name);
    if (!filled) {
      toast.error('No filled form found for this document.');
      return;
    }
    setDownloadingForm(req.id);
    try {
      let doc: any;
      if (filled.type === 'application_form') {
        doc = await buildApplicationFormPdf(filled.data, employee?.organizations?.name, employee?.branches?.name);
      } else if (filled.type === 'starter_checklist') {
        doc = await buildStarterChecklistPdf(filled.data);
      } else {
        doc = await buildBankDetailsPdf(filled.data);
      }
      const safeName = req.name.replace(/[^a-z0-9]+/gi, '_');
      const empName = `${employee?.first_name || ''}_${employee?.last_name || ''}`.replace(/[^a-z0-9_]+/gi, '');
      doc.save(`${safeName}_${empName}.pdf`);
      toast.success(`${req.name} downloaded`);
    } catch (err) {
      console.error('Failed to generate filled form:', err);
      toast.error('Failed to generate the form PDF');
    } finally {
      setDownloadingForm(null);
    }
  };

  const signedDocTitle = (name?: string) =>
    !name ? 'Physical Signed Document' : name.toLowerCase().includes('signed') ? name : `${name} (Signed Document)`;

  const loadAll = async () => {
    setLoadState('loading');
    try {
      const [employeeRes, contractRes, formsRes, requirementsRes, uploadsRes, documentsRes] = await Promise.all([
        supabase.from('employees').select('*, organizations(name), branches(name)').eq('id', employeeId).maybeSingle(),
        supabase.from('contract_approvals').select('*').eq('employee_id', employeeId).eq('status', 'approved')
          .order('approved_at', { ascending: false }).limit(1),
        supabase.from('onboarding_form_responses').select('form_type, form_data').eq('employee_id', employeeId),
        supabase.from('signed_document_requirements').select('*').eq('enabled', true).order('doc_order'),
        supabase.from('signed_document_uploads').select('requirement_id, file_name, file_path').eq('employee_id', employeeId),
        supabase.from('documents').select('title, file_name, file_path').eq('employee_id', employeeId)
          .is('replaced_by_id', null).order('created_at', { ascending: false }),
      ]);
      const failed = [employeeRes, contractRes, formsRes, requirementsRes, uploadsRes, documentsRes].find(r => r.error);
      if (failed) throw failed.error;

      setEmployee(employeeRes.data);
      if (employeeRes.data) ensureEmployeeDocuments(employeeId, null, user?.id).catch(console.error);
      setFormResponses(Object.fromEntries((formsRes.data || []).map((r: any) => [r.form_type, r.form_data])));

      const contract = contractRes.data?.[0] || null;
      setContractApproval(contract);
      setExistingSignedContract(contract?.signed_contract_path
        ? { path: contract.signed_contract_path, name: contract.signed_contract_path.split('/').pop() || 'Signed Contract' }
        : null);

      const requirements = requirementsRes.data || [];
      setSignedDocRequirements(requirements);
      setHasSignedDocs(requirements.length > 0);
      setSignedDocUploads(requirements.map(req => {
        // The current paper in Documents comes first: store accounts cannot write the upload list, so
        // that list may be missing it or still point at a file that has been replaced
        const existing = documentsRes.data?.find(d => d.title === signedDocTitle(req.name))
          || uploadsRes.data?.find(u => u.requirement_id === req.id);
        return {
          requirement_id: req.id,
          file: null,
          uploaded: !!existing,
          file_name: existing?.file_name,
          file_path: existing?.file_path,
        };
      }));
      setLoadState('ready');
    } catch (error) {
      console.error('Could not load the final onboarding steps:', error);
      setLoadState('failed');
    }
  };

  const steps = [
    { id: 'upload', name: 'Signed Contract', icon: FileSignature },
    ...(hasSignedDocs ? [{ id: 'signed-docs', name: 'Physical Signed Documents', icon: FilePen }] : []),
    { id: 'complete', name: 'Activate Profile', icon: Check }
  ];

  const handleDownloadApprovedContractPDF = async () => {
    setDownloadingContract(true);
    try {
      // Generate complete full multi-page 19-clause contract PDF
      const contractContent = (contractApproval?.contract_content as any) || {};
      const doc = await buildCompleteContractPdf({
        contractData: contractContent,
        employeeData: employee || {},
        organizationData: employee?.organizations || {},
        branchData: employee?.branches || {},
        approvalData: contractApproval || {},
      });

      const empName = `${employee?.first_name || ''}_${employee?.last_name || ''}`.trim().replace(/\s+/g, '_') || 'Employee';
      doc.save(`Approved_Employment_Contract_${empName}.pdf`);
      toast.success('Complete approved contract downloaded');
    } catch (err: any) {
      console.error('Failed to generate approved contract:', err);
      toast.error('Failed to download contract PDF: ' + (err.message || 'Unknown error'));
    } finally {
      setDownloadingContract(false);
    }
  };

  const handleOpenFileUrl = async (filePath?: string) => {
    if (!filePath) return;
    try {
      await openStoredFile(filePath);
    } catch (error) {
      toast.error('Failed to open file: ' + changeErrorMessage(error, 'File not found'));
    }
  };

  const warnOldKept = () =>
    toast.warning('The new file is saved, but the old one could not be marked as replaced in Documents.');

  const handleUploadSignedContract = async () => {
    if (!contractApproval) return;
    if (!signedContractFile) {
      if (existingSignedContract) setCurrentStep(prev => prev + 1);
      else toast.error('Please select the signed contract file to upload');
      return;
    }

    setLoading(true);
    setUploadProgress(15);
    const interval = setInterval(() => {
      setUploadProgress(prev => (prev >= 88 ? prev : prev + Math.floor(Math.random() * 12) + 6));
    }, 120);

    try {
      const replacesIds = await documentIdsForFile(employeeId, existingSignedContract?.path);
      const folderId = await getOrCreateEmployeeFolder(employeeId, employee, user?.id);
      const { document, replaceFailed } = await saveEmployeeDocument({
        employeeId,
        folderId,
        title: 'Signed Employment Contract',
        file: signedContractFile,
        path: `employees/${employeeId}/contracts/signed_contract_${employeeId}_${Date.now()}`,
        userId: user?.id,
        replacesIds,
      });
      const signed = {
        signed_contract_path: document.file_path,
        signed_contract_uploaded_at: new Date().toISOString(),
        signed_contract_uploaded_by: user?.id,
      };
      await updateRecord('contract_approvals', contractApproval.id, signed);
      setContractApproval((prev: any) => ({ ...prev, ...signed }));
      setExistingSignedContract({ path: document.file_path, name: signedContractFile.name });
      setSignedContractFile(null);

      const { error: stepError } = await supabase
        .from('employee_onboarding')
        .update({ contract_signed: true })
        .eq('employee_id', employeeId);
      if (stepError) console.error('Could not record the onboarding step:', stepError);

      setUploadProgress(100);
      toast.success('Signed contract uploaded successfully');
      if (replaceFailed) warnOldKept();
      setTimeout(() => {
        setUploadProgress(0);
        setCurrentStep(prev => (prev === 0 ? 1 : prev));
      }, 400);
    } catch (error: unknown) {
      setUploadProgress(0);
      toast.error(changeErrorMessage(error, 'Failed to upload signed contract'));
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  };

  const handleSignedDocFileChange = async (requirementId: string, file: File | null) => {
    if (!file) return;
    const previous = signedDocUploads.find(u => u.requirement_id === requirementId);
    const req = signedDocRequirements.find(r => r.id === requirementId);
    const clearProgress = () => setDocUploadProgress(prev => {
      const next = { ...prev };
      delete next[requirementId];
      return next;
    });

    // Start progress animation
    setDocUploadProgress(prev => ({ ...prev, [requirementId]: 15 }));
    const interval = setInterval(() => {
      setDocUploadProgress(prev => {
        const current = prev[requirementId] || 15;
        if (current >= 90) return prev;
        return { ...prev, [requirementId]: Math.min(current + 15, 90) };
      });
    }, 100);

    try {
      const replacesIds = await documentIdsForFile(employeeId, previous?.file_path);
      const folderId = await getOrCreateEmployeeFolder(employeeId, employee, user?.id);
      const { document, replaceFailed } = await saveEmployeeDocument({
        employeeId,
        folderId,
        title: signedDocTitle(req?.name),
        file,
        path: `employees/${employeeId}/signed-documents/signed_doc_${employeeId}_${requirementId}_${Date.now()}`,
        userId: user?.id,
        replacesIds,
      });

      const { error: listError } = await supabase
        .from('signed_document_uploads')
        .upsert({
          employee_id: employeeId,
          requirement_id: requirementId,
          file_name: file.name,
          file_path: document.file_path,
          file_type: file.type,
          file_size: file.size,
          uploaded_by: user?.id,
        }, { onConflict: 'employee_id,requirement_id' });
      // Not a failure: the paper itself is filed and is found from Documents (store accounts may never
      // write this list, and trying again would only file the same paper twice)
      if (listError) console.warn('Could not update the signed document list:', listError);

      setSignedDocUploads(prev => prev.map(u => 
        u.requirement_id === requirementId 
          ? { ...u, file: null, uploaded: true, file_name: file.name, file_path: document.file_path } 
          : u
      ));
      setDocUploadProgress(prev => ({ ...prev, [requirementId]: 100 }));
      toast.success(`${req?.name || 'Document'} uploaded successfully`);
      if (replaceFailed) warnOldKept();
      setTimeout(clearProgress, 1200);
    } catch (error: unknown) {
      // What was there before is still there
      clearProgress();
      toast.error(`${req?.name || 'Document'} was not uploaded. ${changeErrorMessage(error, 'Please try again.')}`);
    } finally {
      clearInterval(interval);
    }
  };

  const handleUploadSignedDocs = () => {
    const missing = missingSignedDocs();
    if (missing.length > 0) {
      toast.error(`Please upload all mandatory documents: ${missing.map(d => d.name).join(', ')}`);
      return;
    }
    setCurrentStep(prev => prev + 1);
  };

  const handleRemove = async () => {
    if (!removing) return;
    setIsRemoving(true);
    try {
      const isContract = removing === 'contract';
      const path = isContract ? existingSignedContract?.path : signedDocUploads.find(u => u.requirement_id === removing)?.file_path;
      for (const id of await documentIdsForFile(employeeId, path)) {
        await moveToRecycleBin({ id }, user?.name || user?.email || undefined);
      }
      if (isContract) {
        const cleared = { signed_contract_path: null, signed_contract_uploaded_at: null, signed_contract_uploaded_by: null };
        await updateRecord('contract_approvals', contractApproval.id, cleared);
        await supabase.from('employee_onboarding').update({ contract_signed: false }).eq('employee_id', employeeId);
        setContractApproval((prev: any) => ({ ...prev, ...cleared }));
        setExistingSignedContract(null);
      } else {
        const { error } = await supabase
          .from('signed_document_uploads')
          .delete()
          .eq('employee_id', employeeId)
          .eq('requirement_id', removing);
        if (error) throw error;
        setSignedDocUploads(prev => prev.map(u => u.requirement_id === removing
          ? { requirement_id: u.requirement_id, file: null, uploaded: false }
          : u));
      }
      toast.success('File removed. It can be restored from the Recycle Bin for 90 days.');
      setRemoving(null);
    } catch (error) {
      toast.error(changeErrorMessage(error, 'Could not remove this file'));
    } finally {
      setIsRemoving(false);
    }
  };

  const handleComplete = async () => {
    if (!contractApproval || !existingSignedContract || missingSignedDocs().length > 0) {
      toast.error('Upload the signed contract and every required document first');
      return;
    }
    setLoading(true);
    try {
      // Someone who has left must not be made active again by finishing these steps.
      const { data: current, error: readError } = await supabase
        .from('employees')
        .select('id, status, deactivation_reason, leaving_date')
        .eq('id', employeeId)
        .maybeSingle();
      if (readError) throw readError;
      const hasLeft = employeeHasLeft(current);
      // Already working (or on leave): only their papers were being updated
      const alreadyStarted = current?.status === 'active' || current?.status === 'on_leave';

      if (!hasLeft && !alreadyStarted) await updateRecord('employees', employeeId, { status: 'active' });

      const { error: completedError } = await supabase
        .from('employee_onboarding')
        .update({ completed_at: new Date().toISOString() })
        .eq('employee_id', employeeId)
        .is('completed_at', null);
      if (completedError) console.error('Could not record the completion date:', completedError);

      await ensureEmployeeDocuments(employeeId, null, user?.id);

      toast.success(hasLeft
        ? 'Documents saved. This person has left, so their status was not changed.'
        : alreadyStarted
          ? 'Signed documents are up to date.'
          : 'Onboarding process completed. Employee profile is now active.');
      onBack();
    } catch (error: unknown) {
      toast.error(changeErrorMessage(error, 'Failed to complete onboarding'));
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    const currentStepId = steps[currentStep]?.id;
    if (currentStepId === 'upload') {
      await handleUploadSignedContract();
      return;
    }
    if (currentStepId === 'signed-docs') {
      await handleUploadSignedDocs();
      return;
    }
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const progress = ((currentStep + 1) / steps.length) * 100;
  const currentStepId = steps[currentStep]?.id;

  const missingSignedDocs = () => signedDocRequirements.filter(req =>
    req.is_mandatory && !signedDocUploads.find(u => u.requirement_id === req.id)?.uploaded);
  const isUploadingDoc = Object.values(docUploadProgress).some(value => value < 100);
  const hasLeft = employeeHasLeft(employee);
  const alreadyStarted = employee?.status === 'active' || employee?.status === 'on_leave';

  if (loadState !== 'ready') {
    return <FormLoadNotice name="onboarding steps" failed={loadState === 'failed'} onRetry={loadAll} onBack={onBack} />;
  }

  if (!employee || !contractApproval) {
    return (
      <Card className="p-12 text-center space-y-4">
        <AlertCircle className="h-8 w-8 mx-auto text-amber-600" />
        <div>
          <p className="font-semibold">{employee ? 'No approved contract yet' : 'This person was not found'}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {employee
              ? `${employee.first_name} ${employee.last_name} can be activated once the Super Admin has approved their contract.`
              : 'They may have been deleted, or your account cannot open them.'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1.5" />Go back</Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between bg-background border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack} className="rounded-xl border">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">Final Physical Upload & Activation</h1>
              <Badge className="bg-emerald-600 text-white text-xs">Contract Approved</Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Employee: <span className="font-semibold text-foreground">{employee?.first_name} {employee?.last_name}</span> • Stage {currentStep + 1} of {steps.length}
            </p>
          </div>
        </div>
      </div>

      {/* 3-Stage Process Roadmap Card */}
      <Card className="p-5 border bg-slate-50 dark:bg-slate-900/40">
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Standard Post-Approval Workflow</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-background border rounded-xl p-3.5 space-y-1.5 shadow-2xs">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <div className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px]">1</div>
                <span>Download Approved Documents</span>
              </div>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                Download the Super Admin approved employment contract and pre-filled onboarding forms.
              </p>
            </div>
            <div className="bg-background border rounded-xl p-3.5 space-y-1.5 shadow-2xs">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <div className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px]">2</div>
                <span>Physical Employee Signature</span>
              </div>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                Print documents and obtain the candidate's physical wet-signature on all required pages.
              </p>
            </div>
            <div className="bg-background border rounded-xl p-3.5 space-y-1.5 shadow-2xs">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <div className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px]">3</div>
                <span>Upload Scans & Complete</span>
              </div>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                Upload scanned copies to finalize records and transition candidate to active employee.
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Stepper Progress */}
      <Card className="p-5 shadow-sm border space-y-3">
        <Progress value={progress} className="h-2" />
        <div className={`grid gap-3`} style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
          {steps.map((step, index) => {
            const isCurrent = index === currentStep;
            const isCompleted = index < currentStep;

            return (
              <div 
                key={step.id} 
                className={`flex items-center gap-2.5 p-2 rounded-xl text-left border ${
                  isCurrent 
                    ? 'bg-primary text-primary-foreground border-primary' 
                    : isCompleted
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/40 dark:text-emerald-400'
                    : 'bg-muted/40 text-muted-foreground border-border/40 opacity-70'
                }`}
              >
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-semibold ${
                  isCurrent ? 'bg-white/20 text-white' : isCompleted ? 'bg-emerald-200 text-emerald-800' : 'bg-muted'
                }`}>
                  {isCompleted ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </div>
                <span className="text-xs font-medium truncate">{step.name}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Main Container */}
      <Card className="p-6 md:p-8 shadow-sm border">
        {/* Step 1: Upload Signed Contract */}
        {currentStepId === 'upload' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-5">
              <div>
                <h3 className="text-lg font-semibold tracking-tight">Step 1: Upload Physical Signed Contract</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Download the approved contract, have the employee sign it, then upload the scanned PDF/image.
                </p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="gap-2 h-9 text-xs flex-shrink-0"
                onClick={handleDownloadApprovedContractPDF}
                disabled={downloadingContract}
              >
                <Download className="h-3.5 w-3.5" />
                {downloadingContract ? 'Generating Contract...' : 'Download Approved Contract'}
              </Button>
            </div>

            {/* Existing File Card */}
            {existingSignedContract && !signedContractFile && (
              <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between text-xs dark:bg-emerald-950/20 dark:border-emerald-900/40">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <div>
                    <p className="font-semibold text-foreground">Signed Contract On File</p>
                    <p className="text-muted-foreground text-[11px]">{existingSignedContract.name}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" className="h-8 text-xs gap-1.5" onClick={() => handleOpenFileUrl(existingSignedContract.path)}>
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </Button>
                  {canRemove && (
                    <Button variant="ghost" size="sm" className="h-8 text-xs gap-1.5 text-destructive hover:bg-destructive/10" onClick={() => setRemoving('contract')}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  )}
                  <label htmlFor="signed-contract" className="cursor-pointer">
                    <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" asChild>
                      <span>
                        <Upload className="h-3.5 w-3.5" />
                        Replace File
                      </span>
                    </Button>
                  </label>
                </div>
              </div>
            )}

            {/* Always on the page, so "Replace File" works too */}
            <input
              type="file"
              id="signed-contract"
              accept="application/pdf,image/*"
              disabled={loading}
              className="hidden"
              onClick={(e) => { e.currentTarget.value = ''; }}
              onChange={(e) => { if (e.target.files?.[0]) setSignedContractFile(e.target.files[0]); }}
            />

            {/* File Upload Box */}
            {(!existingSignedContract || signedContractFile) && (
              <div className="max-w-xl mx-auto py-4 space-y-3">
                <div className="border-2 border-dashed rounded-2xl p-8 text-center hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                  <label htmlFor="signed-contract" className="cursor-pointer space-y-3 block">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                      <Upload className="h-6 w-6" />
                    </div>
                    {signedContractFile ? (
                      <div>
                        <p className="font-semibold text-primary text-sm">{signedContractFile.name}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {(signedContractFile.size / (1024 * 1024)).toFixed(2)} MB • Click to change file
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-semibold text-foreground text-sm">Click to choose signed contract file</p>
                        <p className="text-xs text-muted-foreground mt-1">Accepted formats: PDF, JPG, PNG (Max 25MB)</p>
                      </div>
                    )}
                  </label>
                </div>

                {signedContractFile && !loading && (
                  <div className="text-center">
                    <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setSignedContractFile(null)}>
                      {existingSignedContract ? 'Keep the current file' : 'Clear selection'}
                    </Button>
                  </div>
                )}

                {signedContractFile && uploadProgress > 0 && (
                  <div className="p-3 bg-muted/40 rounded-xl border space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">Uploading Contract</span>
                      <span className="font-semibold text-primary">{uploadProgress}%</span>
                    </div>
                    <Progress value={uploadProgress} className="h-2" />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Physical Signed Documents */}
        {currentStepId === 'signed-docs' && (
          <div className="space-y-6">
            <div className="border-b pb-5">
              <h3 className="text-lg font-semibold tracking-tight">Step 2: Upload Physical Signed Form Copies</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Download each pre-filled document, obtain the candidate's physical signature, then upload scanned copies.
              </p>
            </div>

            <div className="space-y-3">
              {signedDocRequirements.map((req) => {
                const upload = signedDocUploads.find(u => u.requirement_id === req.id);
                const isUploaded = upload?.uploaded;

                return (
                  <Card key={req.id} className={`p-4 border ${isUploaded ? 'border-emerald-200 bg-emerald-50/20 dark:border-emerald-900/40 dark:bg-emerald-950/10' : ''}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{req.name}</span>
                          {req.is_mandatory && (
                            <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">Required</Badge>
                          )}
                          {isUploaded && (
                            <Badge className="text-[10px] px-1.5 py-0 h-4 bg-emerald-600 text-white">
                              <Check className="h-2.5 w-2.5 mr-1" />
                              Uploaded
                            </Badge>
                          )}
                        </div>
                        {req.description && (
                          <p className="text-xs text-muted-foreground">{req.description}</p>
                        )}
                        {upload?.file_name && (
                          <p className="text-[11px] text-muted-foreground truncate">File: {upload.file_name}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {upload?.file_path && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs gap-1.5"
                            onClick={() => handleOpenFileUrl(upload.file_path)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                        )}
                        {isUploaded && canRemove && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs gap-1.5 text-destructive hover:bg-destructive/10"
                            onClick={() => setRemoving(req.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </Button>
                        )}
                        {getFilledFormForRequirement(req.name) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs gap-1.5"
                            disabled={downloadingForm === req.id}
                            onClick={() => handleDownloadFilledForm(req)}
                          >
                            <Download className="h-3.5 w-3.5" />
                            {downloadingForm === req.id ? 'Generating...' : 'Download Form'}
                          </Button>
                        )}
                        <input
                          type="file"
                          id={`signed-doc-${req.id}`}
                          accept="application/pdf,image/*"
                          className="hidden"
                          disabled={docUploadProgress[req.id] !== undefined && docUploadProgress[req.id] > 0 && docUploadProgress[req.id] < 100}
                          onClick={(e) => { e.currentTarget.value = ''; }}
                          onChange={(e) => handleSignedDocFileChange(req.id, e.target.files?.[0] || null)}
                        />
                        <label htmlFor={`signed-doc-${req.id}`}>
                          <Button 
                            variant={isUploaded ? "outline" : "default"} 
                            size="sm" 
                            className="h-8 text-xs gap-1.5 cursor-pointer" 
                            disabled={docUploadProgress[req.id] !== undefined && docUploadProgress[req.id] > 0 && docUploadProgress[req.id] < 100}
                            asChild
                          >
                            <span>
                              <Upload className="h-3.5 w-3.5" />
                              {isUploaded ? 'Replace' : 'Upload Signed'}
                            </span>
                          </Button>
                        </label>
                      </div>
                    </div>

                    {/* Progress Bar & Percentage */}
                    {docUploadProgress[req.id] !== undefined && docUploadProgress[req.id] > 0 && (
                      <div className="mt-3 pt-3 border-t space-y-1.5 animate-in fade-in duration-200">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-primary flex items-center gap-1.5">
                            <Upload className="h-3 w-3 animate-pulse" />
                            Uploading scanned copy ({req.name})...
                          </span>
                          <span className="font-bold text-primary">{docUploadProgress[req.id]}%</span>
                        </div>
                        <Progress value={docUploadProgress[req.id]} className="h-2" />
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Complete & Activate Profile */}
        {currentStepId === 'complete' && (
          <div className="text-center py-10 space-y-4 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-sm">
              <Check className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold tracking-tight">{hasLeft ? 'Documents Complete' : alreadyStarted ? 'Signed Documents Up To Date' : 'Ready to Activate Employee'}</h3>
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                The contract is approved, and the signed contract and every required signed form are uploaded for{' '}
                <span className="font-semibold text-foreground">{employee?.first_name} {employee?.last_name}</span>.
                {hasLeft && ' This person has left, so they will not be made active.'}
              </p>
            </div>
            <div className="pt-2 flex justify-center gap-2 flex-wrap">
              <Button variant="outline" size="lg" onClick={handlePrevious} disabled={loading} className="gap-2 text-xs h-10">
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous Stage
              </Button>
              <Button onClick={handleComplete} size="lg" className="gap-2 text-xs h-10 px-6 font-semibold" disabled={loading}>
                <Check className="h-4 w-4" />
                {loading ? 'Saving...' : hasLeft || alreadyStarted ? 'Finish' : 'Complete Onboarding & Activate'}
              </Button>
            </div>
          </div>
        )}

        {/* Navigation Bar */}
        {currentStepId !== 'complete' && (
          <div className="flex items-center justify-between mt-8 pt-6 border-t">
            <Button 
              variant="outline" 
              onClick={handlePrevious} 
              disabled={currentStep === 0}
              className="gap-2 text-xs h-9"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous Stage
            </Button>
            
            <Button 
              onClick={handleNext} 
              disabled={
                loading || isUploadingDoc ||
                (currentStepId === 'upload' && !signedContractFile && !existingSignedContract) ||
                (currentStepId === 'signed-docs' && missingSignedDocs().length > 0)
              } 
              className="gap-2 text-xs h-9 px-5"
            >
              {loading ? 'Saving Changes...' : 'Save & Continue'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </Card>

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && !isRemoving && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this signed file?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing === 'contract' ? 'The signed contract' : signedDocRequirements.find(r => r.id === removing)?.name || 'This file'} will
              have to be uploaded again. The removed file can be restored from the Recycle Bin for 90 days.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={isRemoving} onClick={(e) => { e.preventDefault(); handleRemove(); }} className="bg-destructive text-destructive-foreground">
              {isRemoving ? 'Removing...' : 'Remove'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}