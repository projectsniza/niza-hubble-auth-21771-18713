import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/errorUtils';
import { fetchAllPages } from '@/lib/supabasePagination';
import { deleteRecord } from '@/lib/recordChanges';
import { removeEmployee, REMOVAL_MESSAGE } from '@/lib/employeeRemoval';

// Use any for database types to avoid strict type conflicts with Supabase
export type Employee = any;
type EmployeeOnboarding = any;
type ContractApproval = any;

export function useEmployees(filters?: {
  organizationId?: string;
  branchId?: string;
  branchIds?: string[];
  managerId?: string;
  status?: string;
  /** Several statuses at once */
  statuses?: string[];
}) {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Track last fetch params to prevent unnecessary refetches
  const lastFetchParamsRef = useRef<string>('');
  // Only the newest request may fill the list (a slow answer for old filters is dropped).
  const requestRef = useRef(0);

  const filterKey = JSON.stringify(filters || {});

  const fetchEmployees = useCallback(async (force = false) => {
    // Prevent duplicate fetches with same params unless forced
    if (!force && lastFetchParamsRef.current === filterKey) {
      setIsLoading(false);
      return;
    }

    const request = ++requestRef.current;
    const active: NonNullable<typeof filters> = JSON.parse(filterKey);

    const load = () => fetchAllPages<Employee>((from, to) => {
      let query = supabase
        .from('employees')
        .select(`
          id, first_name, last_name, email, phone, job_title, department, status, 
          date_of_birth, join_date, national_insurance_number, address,
          emergency_contact_name, emergency_contact_phone, organization_id, branch_id, team_id, manager_id, user_id, deactivation_reason,
          organization:organizations(id, name),
          branch:branches(id, name),
          team:teams(id, name),
          onboarding:employee_onboarding(id, current_step, completed_at, contract_approved, contract_submitted_for_approval),
          contract_approval:contract_approvals(id, status, created_at, rejection_reason)
        `)
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to);

      // Only show active + deactivated employees unless a specific status filter is set
      if (active.statuses?.length) query = query.in('status', active.statuses);
      else if (active.status) query = query.eq('status', active.status);
      else query = query.in('status', ['active', 'on_leave', 'inactive', 'terminated']);

      if (active.organizationId) query = query.eq('organization_id', active.organizationId);
      if (active.branchIds && active.branchIds.length > 0) query = query.in('branch_id', active.branchIds);
      else if (active.branchId) query = query.eq('branch_id', active.branchId);
      if (active.managerId) query = query.eq('manager_id', active.managerId);
      return query;
    });

    setIsLoading(true);
    try {
      let data: Employee[];
      try {
        data = await load();
      } catch (firstError) {
        // One retry for a dropped connection
        const message = getErrorMessage(firstError);
        if (!message.includes('fetch') && !message.includes('503')) throw firstError;
        await new Promise(r => setTimeout(r, 1500));
        data = await load();
      }
      if (request !== requestRef.current) return;
      setEmployees(data);
      setError(null);
      lastFetchParamsRef.current = filterKey;
    } catch (err: unknown) {
      console.error('Error fetching employees:', err);
      if (request === requestRef.current) setError(getErrorMessage(err));
    } finally {
      if (request === requestRef.current) setIsLoading(false);
    }
  }, [filterKey]);

  const createEmployee = useCallback(async (employeeData: {
    organization_id: string;
    branch_id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone?: string;
    job_title?: string;
    department?: string;
    date_of_birth?: string;
    join_date?: string;
    national_insurance_number?: string;
    address?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    manager_id?: string;
    team_id?: string;
  }) => {
    try {
      const { data, error } = await supabase
        .from('employees')
        .insert({
          ...employeeData,
          status: 'onboarding',
          created_by: user?.id
        })
        .select(`
          *,
          organization:organizations(*),
          branch:branches(*),
          onboarding:employee_onboarding(*)
        `)
        .single();

      if (error) throw error;
      
      setEmployees(prev => [data, ...prev]);
      toast.success('Employee created successfully');
      return { data, error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      toast.error(message);
      return { data: null, error: message };
    }
  }, [user?.id]);

  const updateEmployee = useCallback(async (id: string, updates: Partial<Employee>) => {
    try {
      const { data, error } = await supabase
        .from('employees')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      
      setEmployees(prev => prev.map(emp => emp.id === id ? { ...emp, ...data } : emp));
      toast.success('Employee updated successfully');
      return { data, error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      toast.error(message);
      return { data: null, error: message };
    }
  }, []);

  const deleteEmployee = useCallback(async (id: string) => {
    try {
      const result = await removeEmployee(id, user?.id);
      setEmployees(prev => result === 'deleted'
        ? prev.filter(emp => emp.id !== id)
        : prev.map(emp => (emp.id === id ? { ...emp, status: 'terminated' } : emp)));
      toast.success(REMOVAL_MESSAGE[result]);
      return { error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      toast.error(message);
      return { error: message };
    }
  }, [user?.id]);

  useEffect(() => {
    if (user) {
      fetchEmployees();
    }
  }, [user, fetchEmployees]);

  return {
    employees,
    isLoading,
    error,
    fetchEmployees,
    createEmployee,
    updateEmployee,
    deleteEmployee
  };
}

export function usePendingApprovals() {
  const { user } = useAuth();
  const [pendingApprovals, setPendingApprovals] = useState<ContractApproval[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchedRef = useRef(false);

  const fetchPendingApprovals = useCallback(async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('contract_approvals')
        .select(`
          *,
          employee:employees(
            *,
            organization:organizations(*),
            branch:branches(*)
          )
        `)
        .eq('status', 'pending')
        .order('submitted_at', { ascending: false });

      if (error) throw error;
      
      // Fetch documents for each employee in parallel
      const approvalsWithDocs = await Promise.all((data || []).map(async (approval) => {
        if (approval.employee?.id) {
          const { data: docs, error: docsError } = await supabase
            .from('documents')
            .select('*')
            .eq('employee_id', approval.employee.id)
            .is('replaced_by_id', null)
            .order('created_at', { ascending: false });
          // Without this a failed load looks like "no documents uploaded" to the person signing.
          if (docsError) throw docsError;
          
          return { ...approval, documents: docs || [] };
        }
        return { ...approval, documents: [] };
      }));
      
      setPendingApprovals(approvalsWithDocs);
      setError(null);
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      setError(message);
      console.error('Error fetching pending approvals:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const approveContract = useCallback(async (approvalId: string, signature: string, signatureType: string, signatureDate: string, employerName?: string) => {
    try {
      // One database function does the whole approval (status, signature, onboarding, employee status).
      const { data, error } = await supabase.rpc('approve_contract', {
        p_approval_id: approvalId,
        p_signature: signature,
        p_signature_type: signatureType,
        p_signature_date: signatureDate,
        p_employer_name: employerName || null,
      });
      if (error) throw error;

      setPendingApprovals(prev => prev.filter(a => a.id !== approvalId));
      toast.success('Contract approved successfully');
      return { data, error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      toast.error(message);
      return { data: null, error: message };
    }
  }, []);

  const rejectContract = useCallback(async (approvalId: string, reason: string) => {
    try {
      const { data, error } = await supabase.rpc('reject_contract', {
        p_approval_id: approvalId,
        p_reason: reason,
      });
      if (error) throw error;

      setPendingApprovals(prev => prev.filter(a => a.id !== approvalId));
      toast.success('Contract rejected');
      return { data, error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      toast.error(message);
      return { data: null, error: message };
    }
  }, []);

  const dismissDuplicateApproval = useCallback(async (approvalId: string) => {
    try {
      await deleteRecord('contract_approvals', approvalId, { status: 'pending' });

      setPendingApprovals(prev => prev.filter(a => a.id !== approvalId));
      toast.success('Duplicate submission removed successfully');
      return { success: true, error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      toast.error(message);
      return { success: false, error: message };
    }
  }, []);

  useEffect(() => {
    if (user && !fetchedRef.current) {
      fetchedRef.current = true;
      fetchPendingApprovals();
    }
  }, [user, fetchPendingApprovals]);

  return {
    pendingApprovals,
    isLoading,
    error,
    fetchPendingApprovals,
    refetch: fetchPendingApprovals,
    approveContract,
    rejectContract,
    dismissDuplicateApproval
  };
}

export function useOnboarding(employeeId?: string) {
  const { user } = useAuth();
  const [onboarding, setOnboarding] = useState<EmployeeOnboarding | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const lastEmployeeIdRef = useRef<string | undefined>(undefined);

  const fetchOnboarding = useCallback(async () => {
    if (!employeeId) return;
    
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('employee_onboarding')
        .select('*')
        .eq('employee_id', employeeId)
        .maybeSingle();

      if (error) throw error;
      setOnboarding(data);
    } catch (err: unknown) {
      console.error('Error fetching onboarding:', err);
    } finally {
      setIsLoading(false);
    }
  }, [employeeId]);

  const updateOnboarding = useCallback(async (updates: Partial<EmployeeOnboarding>) => {
    if (!employeeId) return { error: 'No employee ID' };
    
    try {
      const { data, error } = await supabase
        .from('employee_onboarding')
        .update(updates)
        .eq('employee_id', employeeId)
        .select()
        .single();

      if (error) throw error;
      setOnboarding(data);
      return { data, error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      return { data: null, error: message };
    }
  }, [employeeId]);

  const submitContractForApproval = useCallback(async (contractFilePath: string, contractFileName: string) => {
    if (!employeeId) return { error: 'No employee ID' };
    
    try {
      // Check if a pending or draft approval already exists for this employee to prevent duplicates
      const { data: existingApprovals } = await supabase
        .from('contract_approvals')
        .select('id, status')
        .eq('employee_id', employeeId)
        .order('created_at', { ascending: false });

      const pendingExisting = existingApprovals?.find(a => a.status === 'pending' || a.status === 'draft');

      let approvalResult;
      if (pendingExisting) {
        approvalResult = await supabase
          .from('contract_approvals')
          .update({
            contract_file_path: contractFilePath,
            contract_file_name: contractFileName,
            submitted_by: user?.id,
            submitted_at: new Date().toISOString(),
            status: 'pending'
          })
          .eq('id', pendingExisting.id);
      } else {
        approvalResult = await supabase
          .from('contract_approvals')
          .insert({
            employee_id: employeeId,
            contract_file_path: contractFilePath,
            contract_file_name: contractFileName,
            submitted_by: user?.id,
            status: 'pending'
          });
      }

      const onboardingResult = await supabase
        .from('employee_onboarding')
        .update({
          contract_uploaded: true,
          contract_submitted_for_approval: true,
          current_step: 3
        })
        .eq('employee_id', employeeId);

      if (approvalResult.error) throw approvalResult.error;
      if (onboardingResult.error) throw onboardingResult.error;

      toast.success('Contract submitted for approval');
      return { error: null };
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      toast.error(message);
      return { error: message };
    }
  }, [employeeId, user?.id]);

  useEffect(() => {
    if (employeeId && lastEmployeeIdRef.current !== employeeId) {
      lastEmployeeIdRef.current = employeeId;
      fetchOnboarding();
    }
  }, [employeeId, fetchOnboarding]);

  return {
    onboarding,
    isLoading,
    fetchOnboarding,
    updateOnboarding,
    submitContractForApproval
  };
}