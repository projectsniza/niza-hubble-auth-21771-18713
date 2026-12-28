import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowLeft, ArrowRight, User, Briefcase, FileCheck, 
  ClipboardList, Wallet, Edit, Check, ShieldCheck, Clock, Info, AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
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
import ApplicationForm from '@/components/onboarding/ApplicationForm';
import StarterChecklist from '@/components/onboarding/StarterChecklist';
import BankDetailsForm from '@/components/onboarding/BankDetailsForm';
import ContractTemplate from '@/components/onboarding/ContractTemplate';
import DocumentUploadStep, { DocumentUploadStepRef } from '@/components/onboarding/DocumentUploadStep';
import { getOrCreateEmployeeFolder } from '@/lib/ensureEmployeeDocuments';
import { carryCorrections, escapeLike, isFormComplete, type OnboardingFormType } from '@/lib/onboardingRules';
import { changeErrorMessage, updateRecord } from '@/lib/recordChanges';
import { fetchAllPages } from '@/lib/supabasePagination';
import { NizaLoaderInline } from '@/components/ui/niza-loader';

interface FormSettings {
  application: boolean;
  checklist: boolean;
  bank_details: boolean;
}

const BASE_STEPS = [
  { id: 'basic', name: 'Basic Details', icon: User, description: 'Personal, contact & employment basics' },
  { id: 'application', name: 'Application Form', icon: ClipboardList, description: 'Full employment history & qualifications' },
  { id: 'checklist', name: 'Starter Checklist', icon: FileCheck, description: 'HMRC tax code & student loan declaration' },
  { id: 'bank_details', name: 'Bank Details', icon: Wallet, description: 'Salary deposit & payroll account details' },
  { id: 'documents', name: 'Verification Docs', icon: ShieldCheck, description: 'Mandatory ID & right-to-work files' },
  { id: 'contract', name: 'Employment Contract', icon: Briefcase, description: 'Terms & Super Admin approval submission' }
];

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  address: string;
  jobTitle: string;
  department: string;
  joinDate: string;
  nationalInsuranceNumber: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  organizationId: string;
  branchId: string;
  managerId: string;
  contractFile: File | null;
  shareCode: string;
  govPortalLink: string;
  rightToWorkDocument: File | null;
  additionalDocuments: { title: string; file: File | null; expiryDate: string }[];
}

interface Department {
  id: string;
  name: string;
  organization_id: string | null;
  is_active: boolean;
}

// Each person gets a fresh screen, so nothing typed for one can end up on another.
export default function AddEmployee() {
  const { id } = useParams();
  return <OnboardingWizard key={id || 'new'} employeeId={id} />;
}

function OnboardingWizard({ employeeId }: { employeeId?: string }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [managers, setManagers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employeeRecord, setEmployeeRecord] = useState<any>(null);
  // Furthest stage reached: every stage up to it can be opened again from the stepper.
  const [furthestStep, setFurthestStep] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const documentUploadRef = useRef<DocumentUploadStepRef>(null);
  const organizationRef = useRef('');

  // Duplicate candidate warning state
  const [duplicateWarningOpen, setDuplicateWarningOpen] = useState(false);
  const [duplicateEmployeeData, setDuplicateEmployeeData] = useState<any>(null);
  const [duplicateMatchReason, setDuplicateMatchReason] = useState<string>('');
  
  // Form settings from database
  const [formSettings, setFormSettings] = useState<FormSettings>({
    application: true,
    checklist: true,
    bank_details: true
  });
  
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    address: '',
    jobTitle: '',
    department: '',
    joinDate: '',
    nationalInsuranceNumber: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelationship: '',
    organizationId: '',
    branchId: '',
    managerId: '',
    contractFile: null,
    shareCode: '',
    govPortalLink: '',
    rightToWorkDocument: null,
    additionalDocuments: [{ title: '', file: null, expiryDate: '' }]
  });

  // Get active steps based on form settings
  const getActiveSteps = () => {
    return BASE_STEPS.filter(step => {
      if (step.id === 'application') return formSettings.application;
      if (step.id === 'checklist') return formSettings.checklist;
      if (step.id === 'bank_details') return formSettings.bank_details;
      return true;
    });
  };

  const STEPS = getActiveSteps();

  useEffect(() => {
    fetchOrganizations();
    fetchDepartments();
    fetchFormSettings().then((loadedSettings) => {
      if (employeeId) {
        fetchEmployee(employeeId, loadedSettings);
      }
    });
  }, [employeeId]);

  useEffect(() => {
    organizationRef.current = formData.organizationId;
    if (formData.organizationId) {
      fetchBranches(formData.organizationId);
      fetchDepartments(formData.organizationId);
    }
  }, [formData.organizationId]);

  useEffect(() => {
    if (formData.branchId) {
      fetchManagers(formData.branchId);
    }
  }, [formData.branchId]);

  const fetchFormSettings = async () => {
    const { data, error } = await supabase
      .from('onboarding_form_settings')
      .select('*');
    if (error) toast.error('Could not load the onboarding settings: all stages are shown.');
    
    if (data) {
      const settings: FormSettings = {
        application: true,
        checklist: true,
        bank_details: true
      };
      
      data.forEach(setting => {
        if (setting.form_type === 'application') settings.application = setting.enabled ?? true;
        if (setting.form_type === 'checklist') settings.checklist = setting.enabled ?? true;
        if (setting.form_type === 'bank_details') settings.bank_details = setting.enabled ?? true;
      });
      
      setFormSettings(settings);
      return settings;
    }
    return formSettings;
  };

  const fetchEmployee = async (id: string, loadedSettings?: FormSettings) => {
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('*, employee_onboarding(*)')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('This person was not found, or your account cannot open them.');

      const [formsRes, contractRes, docsRes] = await Promise.all([
        supabase.from('onboarding_form_responses').select('form_type, form_data').eq('employee_id', id),
        supabase.from('contract_approvals').select('id, status').eq('employee_id', id).limit(1),
        supabase.from('documents').select('id', { count: 'exact', head: true }).eq('employee_id', id),
      ]);
      const failed = formsRes.error || contractRes.error || docsRes.error;
      if (failed) throw failed;

      setEmployeeRecord(data);
      setFormData({
        firstName: data.first_name || '',
        lastName: data.last_name || '',
        email: data.email || '',
        phone: data.phone || '',
        dateOfBirth: data.date_of_birth || '',
        address: data.address || '',
        jobTitle: data.job_title || '',
        department: data.department || '',
        joinDate: data.join_date || '',
        nationalInsuranceNumber: data.national_insurance_number || '',
        emergencyContactName: data.emergency_contact_name || '',
        emergencyContactPhone: data.emergency_contact_phone || '',
        emergencyContactRelationship: data.emergency_contact_relationship || '',
        organizationId: data.organization_id || '',
        branchId: data.branch_id || '',
        managerId: data.manager_id || '',
        contractFile: null,
        shareCode: '',
        govPortalLink: '',
        rightToWorkDocument: null,
        additionalDocuments: [{ title: '', file: null, expiryDate: '' }]
      });

      const settings = loadedSettings || formSettings;
      const steps = BASE_STEPS.filter(step => {
        if (step.id === 'application') return settings.application;
        if (step.id === 'checklist') return settings.checklist;
        if (step.id === 'bank_details') return settings.bank_details;
        return true;
      });
      const storedStep = Math.min((data.employee_onboarding?.[0]?.current_step || 1) - 1, steps.length - 1);
      // A saved draft is not a finished form
      const formDone = (type: OnboardingFormType) =>
        (formsRes.data || []).some(r => r.form_type === type && isFormComplete(type, r.form_data));

      const isDone = (stepId: string, index: number) => {
        if (stepId === 'basic') return true;
        if (stepId === 'application') return formDone('application_form');
        if (stepId === 'checklist') return formDone('starter_checklist');
        if (stepId === 'bank_details') return formDone('bank_details');
        if (stepId === 'documents') return !!docsRes.count && storedStep > index;
        return !!contractRes.data?.length;
      };
      const firstOpen = steps.findIndex((step, index) => !isDone(step.id, index));
      const step = firstOpen === -1 ? steps.length - 1 : firstOpen;
      setCurrentStep(step);
      setFurthestStep(Math.max(step, storedStep));
    } catch (err) {
      console.error('Could not load the employee:', err);
      setLoadError(changeErrorMessage(err, 'Could not load this person. Please try again.'));
    }
  };

  const fetchOrganizations = async () => {
    const { data, error } = await supabase.from('organizations').select('*').order('name');
    if (error) toast.error('Could not load the organizations. Refresh the page and try again.');
    if (data) setOrganizations(data);
  };

  const fetchBranches = async (orgId: string) => {
    const { data, error } = await supabase.from('branches').select('*').eq('organization_id', orgId).order('name');
    if (error) toast.error('Could not load the branches. Refresh the page and try again.');
    // The organization may have been changed again while this was loading
    if (data && orgId === organizationRef.current) setBranches(data);
  };

  const fetchManagers = async (branchId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, name, email')
      .eq('branch_id', branchId)
      .eq('is_active', true);
    if (error) toast.error('Could not load the managers. Refresh the page and try again.');
    if (data) setManagers(data);
  };

  const fetchDepartments = async (orgId?: string) => {
    try {
      let query = supabase
        .from('departments')
        .select('*')
        .eq('is_active', true)
        .order('name');
      
      if (orgId) {
        query = query.or(`organization_id.eq.${orgId},organization_id.is.null`);
      }
      
      const { data, error } = await query;
      if (error) return;
      setDepartments(data || []);
    } catch (err) {
      console.error('Exception fetching departments:', err);
    }
  };

  const updateFormData = (updates: Partial<FormData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const checkForDuplicateEmployee = async (): Promise<{ isDuplicate: boolean; matchReason?: string; existingEmployee?: any }> => {
    const columns = 'id, first_name, last_name, email, national_insurance_number, status, branch_id, branches(name)';
    const email = formData.email.trim();
    const nino = formData.nationalInsuranceNumber.replace(/\s/g, '').toUpperCase();
    const firstName = formData.firstName.trim();
    const lastName = formData.lastName.trim();
    const branchId = formData.branchId;

    // Check 1: Email match
    const { data: emailMatch, error: emailError } = await supabase
      .from('employees').select(columns).ilike('email', escapeLike(email)).limit(1);
    if (emailError) throw emailError;
    if (emailMatch?.length) {
      return { isDuplicate: true, matchReason: `An employee profile with email "${email}" already exists.`, existingEmployee: emailMatch[0] };
    }

    // Check 2: NINO match (saved with and without spaces, so compared here)
    if (nino.length >= 6) {
      const numbers = await fetchAllPages<{ id: string; national_insurance_number: string | null }>((from, to) =>
        supabase.from('employees').select('id, national_insurance_number')
          .not('national_insurance_number', 'is', null).order('id').range(from, to));
      const match = numbers.find(e => (e.national_insurance_number || '').replace(/\s/g, '').toUpperCase() === nino);
      if (match) {
        const { data: existing, error } = await supabase.from('employees').select(columns).eq('id', match.id).maybeSingle();
        if (error) throw error;
        return {
          isDuplicate: true,
          matchReason: `An employee profile with National Insurance Number "${formData.nationalInsuranceNumber}" already exists.`,
          existingEmployee: existing,
        };
      }
    }

    // Check 3: Same First + Last Name in same Branch
    const { data: nameMatch, error: nameError } = await supabase
      .from('employees').select(columns)
      .ilike('first_name', escapeLike(firstName))
      .ilike('last_name', escapeLike(lastName))
      .eq('branch_id', branchId)
      .limit(1);
    if (nameError) throw nameError;
    if (nameMatch?.length) {
      return { isDuplicate: true, matchReason: `An employee named "${firstName} ${lastName}" is already registered in this branch.`, existingEmployee: nameMatch[0] };
    }
    return { isDuplicate: false };
  };

  // employee_onboarding has no unique rule on employee_id, so an upsert "on conflict employee_id"
  // was rejected (400) on every step change and the step was never remembered.
  const saveOnboardingStep = async (employeeId: string, step: number) => {
    const { data: updated, error } = await supabase
      .from('employee_onboarding')
      .update({ current_step: step })
      .eq('employee_id', employeeId)
      .select('id');
    if (error) { console.error('Could not save onboarding step', error); return; }
    if (!updated || updated.length === 0) {
      const { error: insErr } = await supabase.from('employee_onboarding').insert({ employee_id: employeeId, current_step: step });
      if (insErr) console.error('Could not save onboarding step', insErr);
    }
  };

  /** Open a stage. The furthest one reached is remembered, so going back never loses progress. */
  const openStep = async (step: number, record = employeeRecord) => {
    setCurrentStep(step);
    window.scrollTo(0, 0);
    const furthest = Math.max(step, furthestStep);
    if (record && furthest > furthestStep) {
      setFurthestStep(furthest);
      await saveOnboardingStep(record.id, furthest + 1);
    }
  };

  const basicDetailsProblem = () => {
    if (!formData.firstName.trim() || !formData.lastName.trim() || !formData.email.trim() || !formData.organizationId || !formData.branchId) {
      return 'Please fill in all required fields (Name, Email, Organization, Branch)';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) return 'Enter a valid email address';
    if (!formData.nationalInsuranceNumber.trim()) return 'National Insurance Number is required';
    if (!formData.emergencyContactName.trim() || !formData.emergencyContactPhone.trim()) return 'Emergency contact name and phone are required';
    if (formData.phone && formData.phone.replace(/\s/g, '') === formData.emergencyContactPhone.replace(/\s/g, '')) {
      return 'Emergency contact phone cannot be the same as employee phone';
    }
    return null;
  };

  /** Save the first stage. Gives back the saved person, or null when nothing was saved. */
  const saveBasicStage = async () => {
    const problem = basicDetailsProblem();
    if (problem) {
      toast.error(problem);
      return null;
    }
    if (employeeRecord) return updateBasicDetails();

    setLoading(true);
    try {
      const dupCheck = await checkForDuplicateEmployee();
      if (dupCheck.isDuplicate) {
        setDuplicateEmployeeData(dupCheck.existingEmployee);
        setDuplicateMatchReason(dupCheck.matchReason || 'Possible duplicate employee detected.');
        setDuplicateWarningOpen(true);
        return null;
      }
    } catch (err) {
      console.error('Duplicate employee check failed:', err);
      toast.error('Could not check whether this person already exists, so nothing was saved. Please try again.');
      return null;
    } finally {
      setLoading(false);
    }
    return saveBasicDetails();
  };

  /** After the first save, a refresh must come back to this person instead of an empty form. */
  const continueWithNewPerson = async (record: any) => {
    await openStep(1, record);
    navigate(`/dashboard/onboarding/${record.id}`, { replace: true });
  };

  const handleNext = async () => {
    const currentStepId = STEPS[currentStep]?.id;
    
    if (currentStepId === 'basic') {
      const isNew = !employeeRecord;
      const record = await saveBasicStage();
      if (!record) return;
      if (isNew) await continueWithNewPerson(record);
      else await openStep(currentStep + 1, record);
      return;
    }

    if (currentStepId === 'documents') {
      if (!documentUploadRef.current) return;
      const success = await documentUploadRef.current.saveDocuments();
      if (!success) return;
    }

    if (currentStep < STEPS.length - 1) await openStep(currentStep + 1);
  };

  const handlePrevious = () => {
    if (currentStep > 0) openStep(currentStep - 1);
  };

  const handleStepClick = async (index: number) => {
    if (!employeeRecord || index === currentStep || index > furthestStep) return;
    // Corrections typed on the first stage are saved, not dropped, when jumping ahead
    if (STEPS[currentStep]?.id === 'basic' && !(await saveBasicStage())) return;
    await openStep(index);
  };

  const basicColumns = () => ({
    first_name: formData.firstName.trim(),
    last_name: formData.lastName.trim(),
    email: formData.email.trim(),
    phone: formData.phone,
    date_of_birth: formData.dateOfBirth || null,
    address: formData.address,
    job_title: formData.jobTitle,
    department: formData.department,
    join_date: formData.joinDate || null,
    national_insurance_number: formData.nationalInsuranceNumber.trim().toUpperCase(),
    emergency_contact_name: formData.emergencyContactName,
    emergency_contact_phone: formData.emergencyContactPhone,
    emergency_contact_relationship: formData.emergencyContactRelationship || null,
    organization_id: formData.organizationId,
    branch_id: formData.branchId,
    manager_id: formData.managerId || null
  });

  const updateBasicDetails = async () => {
    if (!employeeRecord) return null;
    
    setLoading(true);
    try {
      const { data: saved, error } = await supabase
        .from('employees')
        .update(basicColumns())
        .eq('id', employeeRecord.id)
        .select('*')
        .maybeSingle();

      if (error) throw error;
      if (!saved) throw new Error('Nothing was saved: your account cannot change this person.');
      try {
        await followCorrections(employeeRecord, saved);
      } catch (copyError) {
        console.error('Could not update the saved forms:', copyError);
        toast.warning('The details are saved, but the forms already filled in may still show the old ones. Please check them.');
      }
      // Later stages read these details, so they must be the saved ones
      setEmployeeRecord((prev: any) => ({ ...prev, ...saved }));
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      toast.success('Basic details updated');
      return saved;
    } catch (error: unknown) {
      toast.error(changeErrorMessage(error, 'Failed to update details'));
      return null;
    } finally {
      setLoading(false);
    }
  };

  /** Forms and the draft contract hold copies of these details; a correction here must reach them too. */
  const followCorrections = async (before: any, after: any) => {
    const fullName = (e: any) => `${e.first_name || ''} ${e.last_name || ''}`.trim();
    const change = (key: string, keys: string[]) => ({ keys, from: before[key], to: after[key] });
    const name = (keys: string[]) => ({ keys, from: fullName(before), to: fullName(after) });

    const branchMoved = before.branch_id !== after.branch_id;
    if (branchMoved) await getOrCreateEmployeeFolder(after.id, undefined, user?.id);
    const addresses: Record<string, string | null> = {};
    if (branchMoved) {
      const { data, error } = await supabase.from('branches').select('id, address').in('id', [before.branch_id, after.branch_id].filter(Boolean));
      if (error) throw error;
      (data || []).forEach(b => { addresses[b.id] = b.address; });
    }
    const workplace = (keys: string[]) => ({ keys, from: addresses[before.branch_id], to: addresses[after.branch_id] });

    const { data: forms, error: formsError } = await supabase
      .from('onboarding_form_responses').select('id, form_type, form_data, signature').eq('employee_id', after.id);
    if (formsError) throw formsError;
    const formChanges: Record<string, { keys: string[]; from: unknown; to: unknown }[]> = {
      application_form: [
        name(['name']), change('address', ['address']), change('phone', ['phone']), change('email', ['email']),
        change('job_title', ['position']), change('join_date', ['start_date']),
        change('organization_id', ['organization_id']), change('branch_id', ['branch_id']), workplace(['branch_address']),
      ],
      starter_checklist: [
        change('first_name', ['first_names']), change('last_name', ['last_name']), change('date_of_birth', ['date_of_birth']),
        change('address', ['address']), change('national_insurance_number', ['national_insurance']), change('join_date', ['employment_start_date']),
      ],
      bank_details: [name(['your_name']), change('phone', ['telephone_number'])],
    };
    for (const form of forms || []) {
      // A form that has been signed stays exactly as it was signed
      if (form.signature) continue;
      const next = carryCorrections(form.form_data as any, formChanges[form.form_type] || []);
      if (next) await updateRecord('onboarding_form_responses', form.id, { form_data: next });
    }

    const { data: contracts, error: contractsError } = await supabase
      .from('contract_approvals').select('id, contract_content').eq('employee_id', after.id).in('status', ['draft', 'rejected']);
    if (contractsError) throw contractsError;
    for (const contract of contracts || []) {
      const next = carryCorrections(contract.contract_content as any, [
        name(['employee_name']), change('address', ['employee_address']), change('join_date', ['commencement_date']),
        change('job_title', ['job_title']), change('organization_id', ['organization_id']), workplace(['place_of_work']),
      ]);
      if (!next) continue;
      // A different employer: its registered details are filled in again from the organization
      if (next.organization_id !== (contract.contract_content as any)?.organization_id) {
        Object.assign(next, { registered_number: '', registered_office: '', vat_number: '' });
      }
      await updateRecord('contract_approvals', contract.id, { contract_content: next });
    }
  };

  const saveBasicDetails = async () => {
    setLoading(true);
    try {
      const { data: employee, error: empError } = await supabase
        .from('employees')
        .insert({
          ...basicColumns(),
          created_by: user?.id,
          status: 'onboarding'
        })
        .select()
        .single();

      if (empError) throw empError;
      setEmployeeRecord(employee);
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      toast.success('Basic details saved');
      return employee;
    } catch (error: unknown) {
      toast.error(changeErrorMessage(error, 'Failed to save details'));
      return null;
    } finally {
      setLoading(false);
    }
  };

  const addDocument = () => {
    setFormData(prev => ({
      ...prev,
      additionalDocuments: [...prev.additionalDocuments, { title: '', file: null, expiryDate: '' }]
    }));
  };

  const updateDocument = (index: number, updates: Partial<typeof formData.additionalDocuments[0]>) => {
    // From the latest state: several rows can be cleared one after another while saving
    setFormData(prev => ({
      ...prev,
      additionalDocuments: prev.additionalDocuments.map((doc, i) => (i === index ? { ...doc, ...updates } : doc))
    }));
  };

  const removeDocument = (index: number) => {
    setFormData(prev => ({ ...prev, additionalDocuments: prev.additionalDocuments.filter((_, i) => i !== index) }));
  };

  const progress = ((currentStep + 1) / STEPS.length) * 100;
  const currentStepId = STEPS[currentStep]?.id;

  // Opening an existing person: never show the empty "new person" form, or saving would add them twice.
  if (employeeId && employeeRecord?.id !== employeeId) {
    return (
      <div className="p-6 lg:p-10 max-w-5xl mx-auto">
        <Card className="p-12 text-center space-y-4">
          {loadError ? (
            <>
              <AlertTriangle className="h-8 w-8 mx-auto text-destructive" />
              <p className="text-sm font-medium">{loadError}</p>
              <div className="flex justify-center gap-2">
                <Button variant="outline" size="sm" onClick={() => navigate('/dashboard/employees')}>Back to Employee Hub</Button>
                <Button size="sm" onClick={() => fetchEmployee(employeeId, formSettings)}>Try again</Button>
              </div>
            </>
          ) : (
            <NizaLoaderInline />
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-background p-6 lg:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-background border rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard/employees')} className="rounded-xl border">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-foreground tracking-tight">Employee Onboarding</h1>
                {employeeRecord && (
                  <Badge variant="outline" className="text-xs bg-muted font-mono">
                    {employeeRecord.first_name} {employeeRecord.last_name}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Stage {currentStep + 1} of {STEPS.length}: <span className="font-semibold text-foreground">{STEPS[currentStep]?.name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {lastSavedTime && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-lg border">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                <span>Saved at {lastSavedTime}</span>
              </div>
            )}
            {employeeRecord && currentStep > 0 && (
              <Button variant="outline" size="sm" onClick={() => openStep(0)} className="h-8 text-xs gap-1.5">
                <Edit className="h-3 w-3" />
                Edit Profile
              </Button>
            )}
          </div>
        </div>

        {/* Stepper Navigation */}
        <Card className="p-5 shadow-sm border">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
              <span>Overall Onboarding Progress</span>
              <span>{Math.round(progress)}% Complete</span>
            </div>
            <Progress value={progress} className="h-2" />

            <div className="grid grid-cols-2 md:grid-cols-6 gap-2 pt-2">
              {STEPS.map((step, index) => {
                const isCurrent = index === currentStep;
                const isCompleted = index !== currentStep && index < furthestStep;
                const isReachable = !!employeeRecord && index <= furthestStep;

                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleStepClick(index)}
                    disabled={loading || index > furthestStep}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-all border ${
                      isCurrent 
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm ring-2 ring-primary/20' 
                        : isCompleted
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/40 dark:text-emerald-400'
                        : isReachable
                        ? 'bg-background text-foreground border-border'
                        : 'bg-muted/40 text-muted-foreground border-border/40 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-semibold ${
                      isCurrent 
                        ? 'bg-white/20 text-white' 
                        : isCompleted 
                        ? 'bg-emerald-200/60 dark:bg-emerald-800 text-emerald-800 dark:text-emerald-200' 
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {isCompleted ? <Check className="h-3.5 w-3.5" /> : index + 1}
                    </div>
                    <div className="truncate">
                      <p className="text-[11px] font-medium leading-tight truncate">{step.name}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Step Content Container */}
        <Card className="p-6 md:p-8 shadow-sm border">
          {/* Step: Basic Details */}
          {currentStepId === 'basic' && (
            <div className="space-y-6">
              <div className="border-b pb-4">
                <h2 className="text-xl font-semibold tracking-tight">Basic Employment Details</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Enter candidate's personal identity, contact details, organization placement, and emergency contacts.
                </p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">First Name *</Label>
                  <Input value={formData.firstName} onChange={(e) => updateFormData({ firstName: e.target.value })} placeholder="John" className="h-9 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Last Name *</Label>
                  <Input value={formData.lastName} onChange={(e) => updateFormData({ lastName: e.target.value })} placeholder="Doe" className="h-9 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Email Address *</Label>
                  <Input type="email" value={formData.email} onChange={(e) => updateFormData({ email: e.target.value })} placeholder="john@example.com" className="h-9 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Phone Number</Label>
                  <Input 
                    value={formData.phone} 
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9\s\-+()]/g, '');
                      updateFormData({ phone: val });
                    }} 
                    placeholder="+44 7xxx xxx xxx" 
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Date of Birth</Label>
                  <Input type="date" value={formData.dateOfBirth} onChange={(e) => updateFormData({ dateOfBirth: e.target.value })} className="h-9 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">National Insurance Number *</Label>
                  <Input value={formData.nationalInsuranceNumber} onChange={(e) => updateFormData({ nationalInsuranceNumber: e.target.value })} placeholder="AB 12 34 56 C" className="h-9 text-sm font-mono uppercase" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Residential Address</Label>
                <Textarea value={formData.address} onChange={(e) => updateFormData({ address: e.target.value })} placeholder="Full residential address and postcode" rows={2} className="text-sm" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Organization *</Label>
                  <Select value={formData.organizationId} onValueChange={(v) => updateFormData({ organizationId: v, branchId: '', managerId: '' })}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select organization" /></SelectTrigger>
                    <SelectContent>
                      {organizations.map(org => (
                        <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Branch Location *</Label>
                  <Select value={formData.branchId} onValueChange={(v) => updateFormData({ branchId: v, managerId: '' })} disabled={!formData.organizationId}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select branch" /></SelectTrigger>
                    <SelectContent>
                      {branches.map(branch => (
                        <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Job Title</Label>
                  <Input value={formData.jobTitle} onChange={(e) => updateFormData({ jobTitle: e.target.value })} placeholder="Store Assistant" className="h-9 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Department</Label>
                  <Select value={formData.department} onValueChange={(v) => updateFormData({ department: v })}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select department" /></SelectTrigger>
                    <SelectContent>
                      {departments.map(dept => (
                        <SelectItem key={dept.id} value={dept.name}>{dept.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Commencement Date</Label>
                  <Input type="date" value={formData.joinDate} onChange={(e) => updateFormData({ joinDate: e.target.value })} className="h-9 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Reporting Line Manager</Label>
                  <Select value={formData.managerId} onValueChange={(v) => updateFormData({ managerId: v })} disabled={!formData.branchId}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select manager" /></SelectTrigger>
                    <SelectContent>
                      {managers.map(manager => (
                        <SelectItem key={manager.id} value={manager.id}>{manager.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold text-sm text-foreground">Emergency Contact Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Contact Full Name *</Label>
                    <Input value={formData.emergencyContactName} onChange={(e) => updateFormData({ emergencyContactName: e.target.value })} placeholder="Emergency contact name" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Contact Phone Number *</Label>
                    <Input value={formData.emergencyContactPhone} onChange={(e) => updateFormData({ emergencyContactPhone: e.target.value })} placeholder="+44 7xxx xxx xxx" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Relationship</Label>
                    <Select value={formData.emergencyContactRelationship} onValueChange={(v) => updateFormData({ emergencyContactRelationship: v })}>
                      <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select relationship" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Spouse">Spouse</SelectItem>
                        <SelectItem value="Parent">Parent</SelectItem>
                        <SelectItem value="Sibling">Sibling</SelectItem>
                        <SelectItem value="Child">Child</SelectItem>
                        <SelectItem value="Friend">Friend</SelectItem>
                        <SelectItem value="Partner">Partner</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step: Application Form */}
          {currentStepId === 'application' && employeeRecord && (
            <ApplicationForm 
              employeeId={employeeRecord.id}
              employeeData={employeeRecord}
              organizations={organizations}
              branches={branches}
              onSave={() => setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
              onNext={handleNext}
              onBack={handlePrevious}
            />
          )}

          {/* Step: Starter Checklist */}
          {currentStepId === 'checklist' && employeeRecord && (
            <StarterChecklist 
              employeeId={employeeRecord.id}
              employeeData={employeeRecord}
              onSave={() => setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
              onNext={handleNext}
              onBack={handlePrevious}
            />
          )}

          {/* Step: Documents */}
          {currentStepId === 'documents' && employeeRecord && (
            <DocumentUploadStep
              ref={documentUploadRef}
              employeeId={employeeRecord.id}
              additionalDocuments={formData.additionalDocuments}
              onUpdateDocument={updateDocument}
              onAddDocument={addDocument}
              onRemoveDocument={removeDocument}
              onDocumentsSaved={() => setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
            />
          )}

          {/* Step: Bank Details */}
          {currentStepId === 'bank_details' && employeeRecord && (
            <BankDetailsForm 
              employeeId={employeeRecord.id}
              employeeData={employeeRecord}
              onSave={() => setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
              onNext={handleNext}
              onBack={handlePrevious}
            />
          )}

          {/* Step: Contract */}
          {currentStepId === 'contract' && employeeRecord && (
            <ContractTemplate 
              employeeId={employeeRecord.id}
              employeeData={employeeRecord}
              organizations={organizations}
              branches={branches}
              onSave={() => setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
              onBack={handlePrevious}
              onSubmit={() => {
                toast.success('Contract submitted for Super Admin review. You can track approval status in Contract Approvals.');
                navigate('/dashboard/employees');
              }}
            />
          )}

          {/* Bottom Navigation for Basic and Documents Steps */}
          {(currentStepId === 'basic' || currentStepId === 'documents') && (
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
              
              <div className="flex items-center gap-3">
                <Button onClick={handleNext} disabled={loading} className="gap-2 text-xs h-9 px-5">
                  {loading ? 'Saving Details...' : 'Save & Continue'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Duplicate Employee Warning Modal */}
        <AlertDialog open={duplicateWarningOpen} onOpenChange={setDuplicateWarningOpen}>
          <AlertDialogContent className="max-w-md">
            <AlertDialogHeader>
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                <AlertDialogTitle>Possible Duplicate Employee Detected</AlertDialogTitle>
              </div>
              <AlertDialogDescription className="space-y-3 pt-2 text-left">
                <p className="text-sm text-foreground font-medium">
                  {duplicateMatchReason}
                </p>
                {duplicateEmployeeData && (
                  <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
                    <p><strong>Existing Name:</strong> {duplicateEmployeeData.first_name || ''} {duplicateEmployeeData.last_name || ''}</p>
                    {duplicateEmployeeData.email && <p><strong>Email:</strong> {duplicateEmployeeData.email}</p>}
                    {duplicateEmployeeData.national_insurance_number && <p><strong>NINO:</strong> {duplicateEmployeeData.national_insurance_number}</p>}
                    <p><strong>Status:</strong> <span className="capitalize">{duplicateEmployeeData.status || 'Active'}</span></p>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Creating another record will cause duplicate onboarding workflows and multiple contract approval requests. We recommend opening the existing profile.
                </p>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col sm:flex-row gap-2">
              <AlertDialogCancel onClick={() => setDuplicateWarningOpen(false)}>
                Go Back & Edit
              </AlertDialogCancel>
              <Button
                variant="outline"
                className="text-xs border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                onClick={async () => {
                  setDuplicateWarningOpen(false);
                  const record = await saveBasicDetails();
                  if (record) await continueWithNewPerson(record);
                }}
                disabled={loading}
              >
                Create Profile Anyway
              </Button>
              {duplicateEmployeeData?.id && (
                <AlertDialogAction
                  className="bg-primary text-primary-foreground text-xs"
                  onClick={() => {
                    setDuplicateWarningOpen(false);
                    navigate(`/dashboard/onboarding/${duplicateEmployeeData.id}`);
                  }}
                >
                  Open Existing Profile
                </AlertDialogAction>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
