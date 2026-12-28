import { useState, useEffect, useRef } from 'react';
import LoadError from '@/components/shared/LoadError';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { useSafetyPlaces } from '@/hooks/useSafetyPlaces';
import { applySafetyScope, safetyLabel } from '@/lib/nizaSafe';
import { fetchAllPages, fetchInBatches } from '@/lib/supabasePagination';
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Info, UserCircle2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { OrgBranchFilter } from '@/components/filters/OrgBranchFilter';
import { isAdminOrHR } from '@/lib/roles';

interface Employee {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  job_title: string | null;
  status: string;
  branch_id: string;
  organization_id: string;
  user_id: string | null;
  branch?: { name: string };
  user_role?: string;
}

const ROLE_LABEL: Record<string, string> = { super_admin: 'Super Admin', hr: 'HR', manager: 'Store Account', employee: 'Employee' };
const STATUS_LABEL: Record<string, string> = {
  active: 'Active', on_leave: 'On leave', pending: 'Pending', onboarding: 'Onboarding', awaiting_approval: 'Awaiting approval',
  awaiting_signature: 'Awaiting signature', inactive: 'Inactive', terminated: 'Left',
};

export default function SafeEmployees() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');

  // Filter state
  const { organizations, branches } = useSafetyPlaces();
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewMode, setViewMode] = useState<'all' | 'organization' | 'branch'>('all');
  const [filterOrg, setFilterOrg] = useState('');
  const [filterBranch, setFilterBranch] = useState('');

  const canFilter = isAdminOrHR(user);

  useEffect(() => {
    if (user?.role === 'manager') {
      setViewMode('branch');
      if (user.organizationId) setFilterOrg(user.organizationId);
      if (user.branchId) setFilterBranch(user.branchId);
    }
  }, [user]);

  useEffect(() => {
    fetchEmployees();
  }, [filterOrg, filterBranch, viewMode, user]);

  const latestLoad = useRef(0);
  const fetchEmployees = async () => {
    if (!user) return;
    const load = ++latestLoad.current;
    setIsLoading(true);
    try {
      const data = await fetchAllPages<any>((from, to) =>
        applySafetyScope(
          supabase.from('employees').select('*, branch:branches(name)').order('first_name').order('id'),
          user,
          { viewMode, org: filterOrg, branch: filterBranch },
        ).range(from, to)
      );
      const roles = await fetchInBatches(data.map(e => e.user_id).filter(Boolean) as string[], async ids => {
        const { data: rows, error } = await supabase.from('user_roles').select('user_id, role').in('user_id', ids);
        if (error) throw error;
        return rows || [];
      });
      // A slower answer for an earlier filter must not replace this one.
      if (load !== latestLoad.current) return;
      const roleByUser = new Map(roles.map(r => [r.user_id, r.role]));
      setEmployees(data.map(emp => ({ ...emp, user_role: emp.user_id ? roleByUser.get(emp.user_id) : undefined })));
      setLoadFailed(false);
    } catch (error) {
      console.error('Error fetching employees:', error);
      if (load === latestLoad.current) setLoadFailed(true);
    } finally {
      if (load === latestLoad.current) setIsLoading(false);
    }
  };

  const nameOf = (emp: Employee) => [emp.first_name, emp.last_name].filter(Boolean).join(' ') || 'No name';

  const filteredEmployees = employees.filter(emp => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch = !q || [nameOf(emp), emp.email, emp.job_title, emp.branch?.name, ROLE_LABEL[emp.user_role || ''] || 'Unassigned']
      .some(v => v?.toLowerCase().includes(q));
    const matchesStatus = statusFilter === 'all' || emp.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const countOf = (status: string) => employees.filter(e => e.status === status).length;

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'super_admin': return <Badge className="bg-primary text-primary-foreground">Super Admin</Badge>;
      case 'hr': return <Badge className="bg-accent text-accent-foreground">HR</Badge>;
      case 'manager': return <Badge className="bg-blue-500 text-white">Store Account</Badge>;
      case 'employee': return <Badge variant="outline">Employee</Badge>;
      default: return <Badge variant="secondary">Unassigned</Badge>;
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground mb-2">Employees ({filteredEmployees.length})</h1>
        <p className="text-muted-foreground">See who works where. Details are edited in the main Employees page.</p>
      </div>

      {canFilter && user?.role !== 'manager' && (
        <OrgBranchFilter
          organizations={organizations}
          branches={branches}
          viewMode={viewMode}
          selectedOrg={filterOrg}
          selectedBranch={filterBranch}
          onViewModeChange={setViewMode}
          onOrgChange={setFilterOrg}
          onBranchChange={setFilterBranch}
          className="mb-6"
        />
      )}

      <Card className="p-4 mb-6 border-primary/20 bg-gradient-to-r from-primary/5 to-accent/5">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
          <p className="text-sm text-foreground">
            To use Niza Safe, employees should be assigned to a place of work. Employees must have a branch assigned to access safety features.
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label className="text-sm font-semibold mb-2 block">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Name, Site, Job Title, Role" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
          </div>
        </div>
        <div>
          <label className="text-sm font-semibold mb-2 block">Filter by status</label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_LABEL).filter(([status]) => status === 'active' || status === statusFilter || countOf(status) > 0).map(([status, label]) => (
                <SelectItem key={status} value={status}>{label} ({countOf(status)})</SelectItem>
              ))}
              <SelectItem value="all">All ({employees.length})</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="overflow-x-auto border-border">
        {loadFailed ? (
          <LoadError what="the employees" onRetry={fetchEmployees} />
        ) : isLoading && employees.length === 0 ? (
          <div className="flex items-center justify-center h-40"><NizaLoaderInline /></div>
        ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Full name</TableHead>
              <TableHead>Job title</TableHead>
              <TableHead>Site</TableHead>
              <TableHead><div className="flex items-center gap-1">Role<Info className="h-4 w-4 text-muted-foreground" /></div></TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEmployees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12">
                  <UserCircle2 className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p className="text-muted-foreground">No employees found</p>
                </TableCell>
              </TableRow>
            ) : (
              filteredEmployees.map((emp) => (
                <TableRow key={emp.id} className="hover:bg-accent/5 transition-colors">
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                        <span className="text-white text-sm font-medium">{emp.first_name?.charAt(0)}{emp.last_name?.charAt(0)}</span>
                      </div>
                      <div>
                        <span className="font-medium text-primary">{nameOf(emp)}</span>
                        <p className="text-xs text-muted-foreground">{emp.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{emp.job_title || 'Not specified'}</TableCell>
                  <TableCell>{emp.branch?.name ? <span className="text-foreground">{emp.branch.name}</span> : <span className="text-destructive font-medium">Unassigned</span>}</TableCell>
                  <TableCell>{getRoleBadge(emp.user_role)}</TableCell>
                  <TableCell>
                    <Badge variant={emp.status === 'active' ? 'default' : 'secondary'} className={emp.status === 'active' ? 'bg-green-500 text-white' : ''}>
                      {safetyLabel(emp.status, STATUS_LABEL)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        )}
      </Card>
    </div>
  );
}
