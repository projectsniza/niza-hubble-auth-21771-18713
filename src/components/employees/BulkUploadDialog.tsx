import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useOrganizations, useBranches } from '@/hooks/useOrganizations';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { getOrCreateEmployeeFolder } from '@/lib/ensureEmployeeDocuments';
import { parseEmployeeCsv } from '@/lib/employeeCsv';
import { fetchAllPages } from '@/lib/supabasePagination';

interface BulkUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function BulkUploadDialog({ open, onOpenChange, onSuccess }: BulkUploadDialogProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [organizationId, setOrganizationId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{
    success: number;
    failed: number;
    errors: string[];
  } | null>(null);

  const { organizations } = useOrganizations();
  const { branches } = useBranches();

  const filteredBranches = organizationId 
    ? branches.filter(b => b.organization_id === organizationId)
    : branches;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.csv')) {
        toast.error('Please upload a CSV file');
        return;
      }
      setSelectedFile(file);
      setUploadResult(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !organizationId || !branchId) {
      toast.error('Please select a file, organization, and branch');
      return;
    }

    setIsUploading(true);
    let successCount = 0;
    let failedCount = 0;

    try {
      const content = await selectedFile.text();
      const parsed = parseEmployeeCsv(content);
      const errors = parsed.problems;

      // Someone already in the system is not added a second time
      const known = parsed.employees.length === 0 ? [] : await fetchAllPages<{ id: string; email: string | null }>((from, to) =>
        supabase.from('employees').select('id, email').order('id').range(from, to));
      const knownEmails = new Set(known.map(e => (e.email || '').trim().toLowerCase()));
      const employees = parsed.employees.filter(emp => {
        if (!knownEmails.has(emp.email.toLowerCase())) return true;
        errors.push(`${emp.first_name} ${emp.last_name}: ${emp.email} is already in the system`);
        return false;
      });
      failedCount = errors.length;

      if (employees.length === 0) {
        setUploadResult({ success: 0, failed: failedCount, errors });
        toast.error('Nobody was imported: no usable rows in this file');
        return;
      }

      // Without these settings we do not know whether documents are needed before someone is active
      const { data: enabledDocSettings, error: settingsError } = await supabase
        .from('bulk_upload_document_settings')
        .select('id')
        .eq('enabled', true)
        .limit(1);
      if (settingsError) throw settingsError;

      // Create bulk upload record
      const { data: bulkUpload, error: bulkError } = await supabase
        .from('bulk_uploads')
        .insert({
          file_name: selectedFile.name,
          total_records: employees.length + failedCount,
          uploaded_by: user?.id,
          organization_id: organizationId,
          branch_id: branchId,
          status: 'processing'
        })
        .select()
        .single();

      if (bulkError) throw bulkError;

      const docsRequired = (enabledDocSettings && enabledDocSettings.length > 0);
      const employeeStatus = docsRequired ? 'pending' : 'active';

      const selectedOrg = organizations.find(o => o.id === organizationId);
      const selectedBranch = branches.find(b => b.id === branchId);

      // Process each employee
      for (const emp of employees) {
        try {
          const { data: insertedEmp, error } = await supabase.from('employees').insert({
            first_name: emp.first_name,
            last_name: emp.last_name,
            email: emp.email,
            phone: emp.phone || null,
            job_title: emp.job_title || null,
            department: emp.department || null,
            date_of_birth: emp.date_of_birth || null,
            join_date: emp.join_date || null,
            emergency_contact_name: emp.emergency_contact_name || null,
            emergency_contact_phone: emp.emergency_contact_phone || null,
            organization_id: organizationId,
            branch_id: branchId,
            bulk_upload_id: bulkUpload.id,
            status: employeeStatus,
            created_by: user?.id
          }).select('id, first_name, last_name, organization_id, branch_id').single();

          if (error) {
            errors.push(`${emp.first_name} ${emp.last_name}: ${error.message}`);
            failedCount++;
          } else {
            if (insertedEmp) {
              await getOrCreateEmployeeFolder(insertedEmp.id, {
                ...insertedEmp,
                organizations: selectedOrg,
                branches: selectedBranch
              }, user?.id);
            }
            successCount++;
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Unknown error';
          errors.push(`${emp.first_name} ${emp.last_name}: ${message}`);
          failedCount++;
        }
      }

      // Update bulk upload record
      const { error: recordError } = await supabase
        .from('bulk_uploads')
        .update({
          processed_records: successCount,
          failed_records: failedCount,
          status: successCount === 0 ? 'failed' : 'completed',
          error_log: errors
        })
        .eq('id', bulkUpload.id);
      if (recordError) console.error('Could not update the bulk upload record:', recordError);

      setUploadResult({ success: successCount, failed: failedCount, errors });
      
      if (successCount > 0) {
        toast.success(`Successfully imported ${successCount} employees`);
        // With rejected rows the window stays open, so the reasons can be read first
        if (errors.length === 0) {
          resetForm();
          onSuccess();
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      toast.error('Upload failed: ' + message);
    } finally {
      setIsUploading(false);
    }
  };

  const downloadTemplate = () => {
    const template = 'first_name,last_name,email,phone,job_title,department,date_of_birth,join_date,emergency_contact_name,emergency_contact_phone\nJohn,Doe,john.doe@example.com,+44123456789,Software Engineer,IT,1990-01-15,2024-01-01,Jane Doe,+44987654321';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employee_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetForm = () => {
    setSelectedFile(null);
    setUploadResult(null);
    setOrganizationId('');
    setBranchId('');
  };

  const handleClose = () => {
    if (isUploading) return;
    const imported = (uploadResult?.success || 0) > 0;
    resetForm();
    if (imported) onSuccess();
    else onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Bulk Employee Upload</DialogTitle>
          <DialogDescription>
            Import multiple employees from a CSV file. Only basic details will be imported.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Organization</Label>
              <Select value={organizationId} onValueChange={(v) => {
                setOrganizationId(v);
                setBranchId('');
              }}>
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
              <Select value={branchId} onValueChange={setBranchId} disabled={!organizationId}>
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

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>CSV File</Label>
              <Button variant="outline" size="sm" onClick={downloadTemplate}>
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </Button>
            </div>
            
            <Card 
              className="p-8 border-dashed cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="flex flex-col items-center gap-2 text-center">
                <FileSpreadsheet className="h-10 w-10 text-muted-foreground" />
                {selectedFile ? (
                  <p className="font-medium">{selectedFile.name}</p>
                ) : (
                  <>
                    <p className="font-medium">Click to upload CSV</p>
                    <p className="text-sm text-muted-foreground">
                      Required: first_name, last_name, email
                    </p>
                  </>
                )}
              </div>
              <Input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onClick={(e) => { e.stopPropagation(); e.currentTarget.value = ''; }}
                onChange={handleFileChange}
              />
            </Card>
          </div>

          {uploadResult && (
            <Alert variant={uploadResult.failed > 0 ? 'destructive' : 'default'}>
              <div className="flex items-start gap-2">
                {uploadResult.failed > 0 ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                )}
                <AlertDescription>
                  <p className="font-medium">
                    {uploadResult.success} imported, {uploadResult.failed} failed
                  </p>
                  {uploadResult.errors.length > 0 && (
                    <ul className="mt-2 text-sm list-disc list-inside max-h-32 overflow-auto">
                      {uploadResult.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </AlertDescription>
              </div>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isUploading}>
            {uploadResult ? 'Close' : 'Cancel'}
          </Button>
          <Button 
            onClick={handleUpload} 
            disabled={!selectedFile || !organizationId || !branchId || isUploading || !!uploadResult}
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}