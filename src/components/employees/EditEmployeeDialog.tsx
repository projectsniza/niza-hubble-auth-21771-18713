import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { updateRecord } from '@/lib/recordChanges';
import { useOrganizations, useBranches } from '@/hooks/useOrganizations';
import { useAuth } from '@/contexts/AuthContext';
import { logActivity } from '@/hooks/useActivityLogs';

interface EditEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: any;
  onSuccess: () => void;
}

export default function EditEmployeeDialog({ 
  open, 
  onOpenChange, 
  employee, 
  onSuccess 
}: EditEmployeeDialogProps) {
  const { user } = useAuth();
  const { organizations } = useOrganizations();
  const { branches } = useBranches();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const canMove = user?.role === 'super_admin' || user?.role === 'hr';

  // Form state
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    address: '',
    job_title: '',
    department: '',
    organization_id: '',
    branch_id: '',
    join_date: '',
    national_insurance_number: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    status: 'active'
  });

  // Fill the form each time it opens, so changes that were cancelled are never saved later.
  useEffect(() => {
    if (open && employee) {
      setFormData({
        first_name: employee.first_name || '',
        last_name: employee.last_name || '',
        email: employee.email || '',
        phone: employee.phone || '',
        date_of_birth: employee.date_of_birth || '',
        address: employee.address || '',
        job_title: employee.job_title || '',
        department: employee.department || '',
        organization_id: employee.organization_id || '',
        branch_id: employee.branch_id || '',
        join_date: employee.join_date || '',
        national_insurance_number: employee.national_insurance_number || '',
        emergency_contact_name: employee.emergency_contact_name || '',
        emergency_contact_phone: employee.emergency_contact_phone || '',
        status: employee.status || 'active'
      });
    }
  }, [open, employee]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const filteredBranches = formData.organization_id
    ? branches.filter(b => b.organization_id === formData.organization_id)
    : branches;

  const handleSubmit = async () => {
    if (!employee?.id) return;

    if (!formData.first_name || !formData.last_name || !formData.email) {
      toast.error('First name, last name, and email are required');
      return;
    }
    if (canMove && formData.organization_id !== (employee.organization_id || '') && !formData.branch_id) {
      toast.error('Select a branch for the new organization');
      return;
    }

    setIsSubmitting(true);
    try {
      // Only Super Admin / HR can change organisation, branch or status.
      const branchChanged = canMove && !!formData.branch_id && formData.branch_id !== employee.branch_id;

      // A branch change goes through the same transfer as the "Transfer" action,
      // so the employee's document folder and documents move with them.
      if (branchChanged) {
        const { error: transferError } = await supabase.rpc('transfer_employee', {
          p_employee_id: employee.id,
          p_new_branch_id: formData.branch_id,
          p_reset_data: false,
        });
        if (transferError) throw transferError;
      }

      const update: Record<string, unknown> = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email,
        phone: formData.phone || null,
        date_of_birth: formData.date_of_birth || null,
        address: formData.address || null,
        job_title: formData.job_title || null,
        department: formData.department || null,
        join_date: formData.join_date || null,
        national_insurance_number: formData.national_insurance_number || null,
        emergency_contact_name: formData.emergency_contact_name || null,
        emergency_contact_phone: formData.emergency_contact_phone || null,
      };
      if (canMove) {
        update.status = formData.status;
        // Bringing someone back from Inactive / Terminated clears their leaving details, the same as
        // "Reactivate" in the employee list; otherwise they show as Active with a "Resigned" badge.
        const wasEnded = employee.status === 'inactive' || employee.status === 'terminated';
        const nowEnded = formData.status === 'inactive' || formData.status === 'terminated';
        if (wasEnded && !nowEnded) {
          update.deactivation_reason = null;
          update.deactivation_notes = null;
          update.leaving_date = null;
        }
      }

      await updateRecord('employees', employee.id, update);

      // Ending employment blocks the login; any other status restores it.
      if (canMove && formData.status !== employee.status && employee.user_id) {
        const ended = formData.status === 'terminated' || formData.status === 'inactive';
        const { error: profileError } = await supabase
          .from('profiles')
          .update({ is_active: !ended })
          .eq('id', employee.user_id);
        if (profileError) throw new Error('Saved, but the login access could not be updated: ' + profileError.message);
      }

      // Log activity for notifications
      if (user) {
        await logActivity({
          userId: user.id,
          userName: user.name,
          userRole: user.role,
          activityType: 'employee_profile_edit',
          activityCategory: 'employees',
          title: 'Employee Profile Updated',
          description: `${user.name} updated ${formData.first_name} ${formData.last_name}'s profile`,
          organizationId: formData.organization_id || undefined,
          branchId: formData.branch_id || undefined,
          metadata: { employee_id: employee.id },
        });
      }

      toast.success('Employee updated successfully');
      onSuccess();
      onOpenChange(false);
    } catch (error: unknown) {
      const message = (error as { message?: string } | null)?.message || 'Unknown error';
      toast.error('Failed to update employee: ' + message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Employee</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="font-medium text-sm text-muted-foreground">Personal Information</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="first_name">First Name *</Label>
                <Input
                  id="first_name"
                  value={formData.first_name}
                  onChange={(e) => handleInputChange('first_name', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Last Name *</Label>
                <Input
                  id="last_name"
                  value={formData.last_name}
                  onChange={(e) => handleInputChange('last_name', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date_of_birth">Date of Birth</Label>
                <Input
                  id="date_of_birth"
                  type="date"
                  value={formData.date_of_birth}
                  onChange={(e) => handleInputChange('date_of_birth', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="national_insurance_number">NI Number</Label>
                <Input
                  id="national_insurance_number"
                  value={formData.national_insurance_number}
                  onChange={(e) => handleInputChange('national_insurance_number', e.target.value)}
                  placeholder="AB123456C"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={formData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                rows={2}
              />
            </div>
          </div>

          {/* Employment Information */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="font-medium text-sm text-muted-foreground">Employment Information</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="job_title">Job Title</Label>
                <Input
                  id="job_title"
                  value={formData.job_title}
                  onChange={(e) => handleInputChange('job_title', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  value={formData.department}
                  onChange={(e) => handleInputChange('department', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Organization</Label>
                <Select 
                  value={formData.organization_id} 
                  disabled={!canMove}
                  onValueChange={(v) => {
                    handleInputChange('organization_id', v);
                    handleInputChange('branch_id', '');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map(org => (
                      <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Branch</Label>
                <Select 
                  value={formData.branch_id} 
                  onValueChange={(v) => handleInputChange('branch_id', v)}
                  disabled={!canMove || !formData.organization_id}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredBranches.map(branch => (
                      <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="join_date">Join Date</Label>
                <Input
                  id="join_date"
                  type="date"
                  value={formData.join_date}
                  onChange={(e) => handleInputChange('join_date', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select 
                  value={formData.status} 
                  onValueChange={(v) => handleInputChange('status', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="onboarding">Onboarding</SelectItem>
                    {/* Set by the contract steps, so only shown for someone who is at that stage */}
                    {employee?.status === 'awaiting_approval' && <SelectItem value="awaiting_approval">Waiting Approval</SelectItem>}
                    {employee?.status === 'awaiting_signature' && <SelectItem value="awaiting_signature">Awaiting Signature</SelectItem>}
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="on_leave">On Leave</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="terminated">Terminated</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="font-medium text-sm text-muted-foreground">Emergency Contact</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emergency_contact_name">Name</Label>
                <Input
                  id="emergency_contact_name"
                  value={formData.emergency_contact_name}
                  onChange={(e) => handleInputChange('emergency_contact_name', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergency_contact_phone">Phone</Label>
                <Input
                  id="emergency_contact_phone"
                  value={formData.emergency_contact_phone}
                  onChange={(e) => handleInputChange('emergency_contact_phone', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
