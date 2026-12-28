import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from '@/components/ui/table';
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter 
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
  Upload, FileText, Check, X, Loader2, User, Building, MapPin, 
  Calendar, AlertCircle, CheckCircle2, Trash2, Pencil, Eye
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
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import EditEmployeeDialog from '@/components/employees/EditEmployeeDialog';
import { getOrCreateEmployeeFolder } from '@/lib/ensureEmployeeDocuments';
import { openStoredFile, saveEmployeeDocument } from '@/lib/employeeDocuments';
import { removeEmployee, REMOVAL_MESSAGE } from '@/lib/employeeRemoval';
import { changeErrorMessage, updateRecord } from '@/lib/recordChanges';
import { chunkValues } from '@/lib/supabasePagination';

interface BulkEmployee {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  job_title: string | null;
  department: string | null;
  status: string;
  bulk_upload_id: string;
  created_at: string;
  branch: {
    name: string;
  } | null;
  organization: {
    name: string;
  } | null;
}

interface DocumentRequirement {
  id: string;
  name: string;
  description: string | null;
  is_mandatory: boolean;
  enabled: boolean;
}

interface UploadedDoc {
  requirement_id: string;
  file: File | null;
  uploaded: boolean;
  document_id?: string;
  expiry_date: string;
}

export default function BulkUploadedEmployees() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<BulkEmployee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [documentRequirements, setDocumentRequirements] = useState<DocumentRequirement[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<BulkEmployee | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
  const [existingDocs, setExistingDocs] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isActivatingAll, setIsActivatingAll] = useState(false);

  const [docsEnabled, setDocsEnabled] = useState<boolean | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<any>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    setLoadFailed(false);
    try {
      // Fetch document requirements from bulk upload settings FIRST
      // so we know the mode before rendering
      const { data: allSettings, error: settingsError } = await supabase
        .from('bulk_upload_document_settings')
        .select('*')
        .order('doc_order');
      if (settingsError) throw settingsError;

      const enabledSettings = (allSettings || []).filter(d => d.enabled === true);
      setDocsEnabled(enabledSettings.length > 0);
      setDocumentRequirements(enabledSettings.map(d => ({
        id: d.id,
        name: d.name,
        description: d.description,
        is_mandatory: d.is_mandatory,
        enabled: d.enabled
      })));

      // Fetch bulk uploaded employees with pending status
      const { data: empData, error: empError } = await supabase
        .from('employees')
        .select(`
          id, first_name, last_name, email, job_title, department, status, 
          bulk_upload_id, created_at,
          branch:branches(name),
          organization:organizations(name)
        `)
        .not('bulk_upload_id', 'is', null)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (empError) throw empError;
      setEmployees(empData || []);
    } catch (error: any) {
      setLoadFailed(true);
      toast.error('Failed to load data: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  /** Only people still waiting are changed; gives back how many really were. */
  const activate = async (ids: string[]) => {
    let changed = 0;
    for (const batch of chunkValues(ids)) {
      const { data, error } = await supabase
        .from('employees')
        .update({ status: 'active' })
        .in('id', batch)
        .eq('status', 'pending')
        .select('id');
      if (error) throw error;
      changed += data?.length || 0;
    }
    if (changed === 0) throw new Error('nobody was changed. Your account may not be allowed to, or they are already active.');
    return changed;
  };

  const handleActivateAll = async () => {
    if (employees.length === 0) return;
    setIsActivatingAll(true);
    try {
      const changed = await activate(employees.map(e => e.id));
      if (changed < employees.length) toast.warning(`${changed} of ${employees.length} employees activated`);
      else toast.success(`${changed} employees activated and moved to Pending Accounts`);
    } catch (error: any) {
      toast.error('Failed to activate: ' + error.message);
    } finally {
      setIsActivatingAll(false);
      fetchData();
    }
  };

  const handleActivateSingle = async (employeeId: string) => {
    setBusyId(employeeId);
    try {
      await activate([employeeId]);
      toast.success('Employee activated and moved to Pending Accounts');
      fetchData();
    } catch (error: any) {
      toast.error('Failed to activate: ' + error.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!deleteId) return;
    setBusyId(deleteId);
    try {
      toast.success(REMOVAL_MESSAGE[await removeEmployee(deleteId, user?.id)]);
      setDeleteId(null);
      fetchData();
    } catch (error: any) {
      toast.error('Failed to delete: ' + error.message);
    } finally {
      setBusyId(null);
    }
  };

  const openEditDialog = async (employeeId: string) => {
    setBusyId(employeeId);
    const { data, error } = await supabase.from('employees').select('*').eq('id', employeeId).maybeSingle();
    setBusyId(null);
    if (error || !data) {
      toast.error('Could not open this employee. Please try again.');
      return;
    }
    setEditingEmployee(data);
  };

  const openUploadDialog = async (employee: BulkEmployee) => {
    setBusyId(employee.id);
    // Current documents, newest first (replaced ones are history)
    const { data: existingDocuments, error } = await supabase
      .from('documents')
      .select('*')
      .eq('employee_id', employee.id)
      .is('replaced_by_id', null)
      .order('created_at', { ascending: false });
    setBusyId(null);
    if (error) {
      toast.error('Could not load the documents already uploaded. Please try again.');
      return;
    }
    setSelectedEmployee(employee);
    setExistingDocs(existingDocuments || []);
    
    // Initialize upload state
    setUploadedDocs(documentRequirements.map(req => {
      const existing = existingDocuments?.find(d => d.title === req.name);
      return {
        requirement_id: req.id,
        file: null,
        uploaded: !!existing,
        document_id: existing?.id,
        expiry_date: existing?.expiry_date || '',
      };
    }));
    
    setIsDialogOpen(true);
  };

  const existingFor = (doc: UploadedDoc) => existingDocs.find(d => d.id === doc.document_id);
  const isChanged = (doc: UploadedDoc) =>
    !!doc.file || (doc.uploaded && doc.expiry_date !== (existingFor(doc)?.expiry_date || ''));

  const handleFileSelect = (requirementId: string, file: File | null) => {
    setUploadedDocs(prev => prev.map(doc => 
      // The old document's date does not belong to its replacement; without a new file it comes back
      doc.requirement_id === requirementId
        ? { ...doc, file, expiry_date: doc.uploaded ? (file ? '' : existingFor(doc)?.expiry_date || '') : doc.expiry_date }
        : doc
    ));
  };

  const handleDateChange = (requirementId: string, value: string) => {
    setUploadedDocs(prev => prev.map(doc => 
      doc.requirement_id === requirementId ? { ...doc, expiry_date: value } : doc
    ));
  };

  const handleUploadDocuments = async () => {
    if (!selectedEmployee) return;
    const changes = uploadedDocs.filter(isChanged);
    const missing = documentRequirements.filter(r => r.is_mandatory
      && !uploadedDocs.some(d => d.requirement_id === r.id && (d.uploaded || d.file)));
    if (changes.length === 0 && missing.length > 0) {
      toast.info(`Still needed: ${missing.map(r => r.name).join(', ')}`);
      return;
    }

    setIsUploading(true);
    try {
      const folderId = changes.some(d => d.file)
        ? await getOrCreateEmployeeFolder(selectedEmployee.id, undefined, user?.id)
        : null;

      for (const doc of changes) {
        const requirement = documentRequirements.find(r => r.id === doc.requirement_id);
        if (!requirement) continue;
        let saved: any;
        if (doc.file) {
          const result = await saveEmployeeDocument({
            employeeId: selectedEmployee.id,
            folderId,
            title: requirement.name,
            file: doc.file,
            path: `employees/${selectedEmployee.id}/documents/${requirement.name.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}`,
            userId: user?.id,
            replacesIds: doc.document_id ? [doc.document_id] : [],
            extra: { expiry_date: doc.expiry_date || null },
          });
          if (result.replaceFailed) toast.warning(`The new ${requirement.name} is saved, but the old one could not be marked as replaced.`);
          saved = result.document;
        } else {
          await updateRecord('documents', doc.document_id!, { expiry_date: doc.expiry_date || null });
          saved = { ...existingFor(doc), expiry_date: doc.expiry_date || null };
        }
        // Marked as done straight away, so a retry after an error never uploads it twice
        setExistingDocs(prev => [saved, ...prev.filter(d => d.id !== saved.id)]);
        setUploadedDocs(prev => prev.map(d => d.requirement_id === doc.requirement_id
          ? { ...d, file: null, uploaded: true, document_id: saved.id, expiry_date: saved.expiry_date || '' }
          : d));
      }

      if (missing.length === 0) {
        await activate([selectedEmployee.id]);
        toast.success('All mandatory documents uploaded. Employee is now active!');
      } else {
        toast.success(`Saved. Still needed: ${missing.map(r => r.name).join(', ')}`);
      }

      setIsDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error('Could not finish: ' + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleViewDocument = async (filePath: string) => {
    try {
      await openStoredFile(filePath);
    } catch (error) {
      toast.error('Could not open document: ' + changeErrorMessage(error, 'File not found'));
    }
  };

  const getDocStatus = (requirement: DocumentRequirement) => {
    const docState = uploadedDocs.find(d => d.requirement_id === requirement.id);
    if (docState?.uploaded) return 'uploaded';
    if (docState?.file) return 'selected';
    return 'pending';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <NizaLoaderInline />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Bulk Uploaded Employees
              </CardTitle>
              <CardDescription>
                {docsEnabled
                  ? 'Employees added via bulk upload who need their documents uploaded before activation'
                  : 'Employees added via bulk upload — no document requirements configured, activate to move to Pending Accounts'}
              </CardDescription>
            </div>
            {employees.length > 0 && docsEnabled === false && (
              <Button onClick={handleActivateAll} disabled={isActivatingAll} className="gap-2">
                {isActivatingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Activate All ({employees.length})
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loadFailed ? (
            <div className="text-center py-12 space-y-3" role="alert">
              <p className="font-medium">Bulk uploaded employees could not be loaded</p>
              <Button size="sm" variant="outline" onClick={fetchData}>Try again</Button>
            </div>
          ) : employees.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CheckCircle2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">No pending bulk uploads</p>
              <p className="text-sm">All bulk uploaded employees have been processed</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Job Title</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead>Uploaded On</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {employee.first_name?.[0]}{employee.last_name?.[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{employee.first_name} {employee.last_name}</p>
                          <p className="text-sm text-muted-foreground">{employee.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{employee.job_title || '-'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-muted-foreground" />
                        {employee.branch?.name || 'Unassigned'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Building className="h-3 w-3 text-muted-foreground" />
                        {employee.organization?.name || '-'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {format(new Date(employee.created_at), 'MMM d, yyyy')}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        {docsEnabled ? 'Pending Documents' : 'Pending Activation'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        {docsEnabled ? (
                          <Button size="sm" disabled={busyId === employee.id} onClick={() => openUploadDialog(employee)}>
                            <Upload className="h-4 w-4 mr-2" />
                            Upload Docs
                          </Button>
                        ) : (
                          <Button size="sm" disabled={busyId === employee.id} onClick={() => handleActivateSingle(employee.id)}>
                            <CheckCircle2 className="h-4 w-4 mr-2" />
                            Activate
                          </Button>
                        )}
                        <Button size="sm" variant="outline" disabled={busyId === employee.id} onClick={() => openEditDialog(employee.id)}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Edit
                        </Button>
                        <Button size="sm" variant="outline" className="text-destructive hover:bg-destructive/10" onClick={() => setDeleteId(employee.id)} aria-label="Delete employee">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Upload Documents Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Upload Documents for {selectedEmployee?.first_name} {selectedEmployee?.last_name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {documentRequirements.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No document requirements configured</p>
                <p className="text-sm">Configure documents in Onboarding Settings</p>
              </div>
            ) : (
              documentRequirements.map((requirement) => {
                const status = getDocStatus(requirement);
                const docState = uploadedDocs.find(d => d.requirement_id === requirement.id);
                
                return (
                  <Card key={requirement.id} className={status === 'uploaded' ? 'border-green-200 bg-green-50/50' : ''}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{requirement.name}</h4>
                            {requirement.is_mandatory && (
                              <Badge variant="destructive" className="text-xs">Required</Badge>
                            )}
                            {status === 'uploaded' && (
                              <Badge variant="default" className="bg-green-500 text-xs">
                                <Check className="h-3 w-3 mr-1" />
                                Uploaded
                              </Badge>
                            )}
                          </div>
                          {requirement.description && (
                            <p className="text-sm text-muted-foreground mt-1">{requirement.description}</p>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-2">
                            <div className="flex flex-col gap-3 w-full">
                              <div className="flex items-center gap-2 justify-end">
                                {existingFor(docState!) && !docState?.file && (
                                  <Button type="button" variant="outline" size="sm" onClick={() => handleViewDocument(existingFor(docState!).file_path)}>
                                    <Eye className="h-4 w-4 mr-2" />
                                    View
                                  </Button>
                                )}
                                {docState?.file && (
                                  <Button type="button" variant="ghost" size="sm" onClick={() => handleFileSelect(requirement.id, null)}>Clear</Button>
                                )}
                                <Input
                                  type="file"
                                  onClick={(e) => { e.currentTarget.value = ''; }}
                                  id={`file-${requirement.id}`}
                                  className="hidden"
                                  onChange={(e) => handleFileSelect(requirement.id, e.target.files?.[0] || null)}
                                  accept="*/*"
                                />
                                <Label 
                                  htmlFor={`file-${requirement.id}`}
                                  className="cursor-pointer inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-3"
                                >
                                  <Upload className="h-4 w-4 mr-2" />
                                  {docState?.uploaded ? 'Replace' : 'Select File'}
                                </Label>
                              </div>
                              {docState?.file && (
                                <span className="text-xs text-muted-foreground text-right truncate">
                                  {docState.file.name}
                                </span>
                              )}
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <Label htmlFor={`expiry-${requirement.id}`} className="text-xs text-muted-foreground">
                                    Expiry Date
                                  </Label>
                                  <Input
                                    id={`expiry-${requirement.id}`}
                                    type="date"
                                    value={docState?.expiry_date || ''}
                                    onChange={(e) => handleDateChange(requirement.id, e.target.value)}
                                    className="h-8 text-sm"
                                  />
                                </div>
                              </div>
                            </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleUploadDocuments} 
              disabled={isUploading || documentRequirements.length === 0}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Save
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EditEmployeeDialog
        open={!!editingEmployee}
        onOpenChange={(open) => !open && setEditingEmployee(null)}
        employee={editingEmployee}
        onSuccess={fetchData}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Employee?</AlertDialogTitle>
            <AlertDialogDescription>
              This employee is deleted for good. Uploaded documents stay in Company Documents. Someone who already has timesheets is deactivated instead, so their history is kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={!!busyId} onClick={(e) => { e.preventDefault(); handleDeleteEmployee(); }} className="bg-destructive text-destructive-foreground">{busyId ? 'Deleting...' : 'Delete'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
