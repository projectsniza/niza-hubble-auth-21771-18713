import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import LoadError from '@/components/shared/LoadError';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { loadPeopleNames, useSafetyPlaces } from '@/hooks/useSafetyPlaces';
import { applySafetyScope, RISK_KINDS, RISK_STATUSES, safetyFiles, safetyLabel, type RiskKind, type SafetyFile } from '@/lib/nizaSafe';
import { buildRiskHtml, openPrintWindow } from '@/lib/safetyPrint';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, AlertTriangle, AlertCircle, Clipboard, Plus, Search, Eye, Edit, Trash2, Paperclip, Printer } from "lucide-react";
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { FileAttachment, FileViewer } from '@/components/shared/FileAttachment';
import { OrgBranchFilter } from '@/components/filters/OrgBranchFilter';
import { isAdminOrHR } from '@/lib/roles';
import { fetchAllPages } from '@/lib/supabasePagination';

type RiskForm = {
  title: string;
  description: string;
  hazard_description: string;
  control_measures: string;
  risk_level: string;
  chemical_name: string;
  storage_requirements: string;
  exposure_limits: string;
  sds_expiry_date: string;
  location_details: string;
  priority: string;
  resolution_notes: string;
  responsibilities: string;
  review_date: string;
};

const emptyForm = (): RiskForm => ({
  title: '',
  description: '',
  hazard_description: '',
  control_measures: '',
  risk_level: 'medium',
  chemical_name: '',
  storage_requirements: '',
  exposure_limits: '',
  sds_expiry_date: '',
  location_details: '',
  priority: 'medium',
  resolution_notes: '',
  responsibilities: '',
  review_date: '',
});

const TAB_KIND: Record<string, RiskKind> = { 'risk-assessments': 'risk', coshh: 'coshh', hazards: 'hazard', methods: 'method' };
const LEVELS = ['low', 'medium', 'high'];

export default function RiskManagement() {
  const { toast } = useToast();
  const { user } = useAuth();
  // The home page links straight to a tab, a search or a new record.
  const [params, setParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(TAB_KIND[params.get('tab') || ''] ? params.get('tab')! : 'risk-assessments');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [records, setRecords] = useState<Record<RiskKind, any[]>>({ risk: [], coshh: [], hazard: [], method: [] });
  const [people, setPeople] = useState<Record<string, string>>({});
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: RiskKind; id: string; name: string } | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [dialogType, setDialogType] = useState<RiskKind>('risk');
  const [searchTerm, setSearchTerm] = useState(params.get('search') || '');
  
  // Page-level filter
  const { organizations, branches, organizationName, branchName } = useSafetyPlaces();
  const [viewMode, setViewMode] = useState<'all' | 'organization' | 'branch'>('all');
  const [filterOrg, setFilterOrg] = useState('');
  const [filterBranch, setFilterBranch] = useState('');

  // Create dialog org/branch selection
  const [selectedOrg, setSelectedOrg] = useState<string>('');
  const [selectedBranch, setSelectedBranch] = useState<string>('');

  // Form states
  const [formData, setFormData] = useState<RiskForm>(emptyForm);

  const [attachedFiles, setAttachedFiles] = useState<SafetyFile[]>([]);

  const isAdmin = user?.role === 'super_admin' || user?.role === 'hr' || user?.role === 'manager';
  const canFilter = isAdminOrHR(user);
  // The store is chosen in the form, unless the account belongs to a single one.
  const picksBranch = user?.role === 'super_admin' || (user?.role === 'hr' && (!user.branchId || (user.branchIds?.length || 0) > 1 || user.hrAccessLevel !== 'branch'));
  // Staff can report a hazard. The other records are kept by managers.
  const canCreate = (kind: RiskKind) => isAdmin || kind === 'hazard';

  useEffect(() => {
    // Store accounts: auto-scope
    if (user?.role === 'manager') {
      setViewMode('branch');
      if (user.organizationId) setFilterOrg(user.organizationId);
      if (user.branchId) setFilterBranch(user.branchId);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [user, filterOrg, filterBranch, viewMode]);

  useEffect(() => {
    if (params.get('new') && canCreate(TAB_KIND[activeTab])) openCreateDialog(TAB_KIND[activeTab]);
    if (params.size) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latestLoad = useRef(0);
  const fetchData = async () => {
    if (!user) return;
    const load = ++latestLoad.current;
    setIsLoading(true);
    try {
      const kinds = Object.keys(RISK_KINDS) as RiskKind[];
      const lists = await Promise.all(kinds.map(kind =>
        fetchAllPages<any>((from, to) =>
          applySafetyScope(
            (supabase.from(RISK_KINDS[kind].table as any) as any).select('*').order('created_at', { ascending: false }).order('id'),
            user,
            { viewMode, org: filterOrg, branch: filterBranch },
          ).range(from, to)
        )
      ));
      // A slower answer for an earlier filter must not replace this one.
      if (load !== latestLoad.current) return;
      setRecords(Object.fromEntries(kinds.map((kind, i) => [kind, lists[i]])) as Record<RiskKind, any[]>);
      setLoadFailed(false);
      const names = await loadPeopleNames(lists.flat().map(r => r.reported_by || r.created_by));
      if (load === latestLoad.current) setPeople(names);
    } catch (error) {
      console.error('Error fetching data:', error);
      if (load === latestLoad.current) setLoadFailed(true);
    } finally {
      if (load === latestLoad.current) setIsLoading(false);
    }
  };

  const getFilesColumn = (item: any, type: RiskKind): SafetyFile[] => {
    if (type === 'risk') return safetyFiles(item.evidence_files);
    if (type === 'hazard') return safetyFiles(item.images);
    if (type === 'method') return safetyFiles(item.attachments);
    if (!item.sds_file_path) return [];
    // Only the path is stored: keep its ending so the file previews and downloads properly.
    const ending = /\.\w+$/.exec(item.sds_file_path)?.[0] || '';
    return [{ name: `SDS Document${ending}`, path: item.sds_file_path }];
  };

  const openCreateDialog = (type: RiskKind) => {
    setDialogType(type);
    setFormData(emptyForm());
    setAttachedFiles([]);
    setSelectedOrg(organizations.length === 1 ? organizations[0].id : '');
    setSelectedBranch('');
    setShowCreateDialog(true);
  };

  const openViewDialog = (item: any, type: RiskKind) => {
    setDialogType(type);
    setSelectedItem(item);
    setShowViewDialog(true);
  };

  const openEditDialog = (item: any, type: RiskKind) => {
    setDialogType(type);
    setSelectedItem(item);
    setFormData({
      title: item.title || '',
      description: item.description || '',
      hazard_description: item.hazard_description || '',
      control_measures: item.control_measures || '',
      risk_level: item.risk_level || 'medium',
      chemical_name: item.chemical_name || '',
      storage_requirements: item.storage_requirements || '',
      exposure_limits: item.exposure_limits || '',
      sds_expiry_date: item.sds_expiry_date?.slice(0, 10) || '',
      location_details: item.location_details || '',
      priority: item.priority || 'medium',
      resolution_notes: item.resolution_notes || '',
      responsibilities: item.responsibilities || '',
      review_date: item.review_date?.slice(0, 10) || '',
    });
    setAttachedFiles(getFilesColumn(item, type));
    setShowEditDialog(true);
  };

  /** The columns each kind of record keeps from the form. */
  const formColumns = (kind: RiskKind): Record<string, unknown> => {
    const title = formData.title.trim();
    switch (kind) {
      case 'risk':
        return {
          title,
          description: formData.description,
          hazard_description: formData.hazard_description,
          control_measures: formData.control_measures,
          risk_level: formData.risk_level,
          review_date: formData.review_date || null,
          evidence_files: attachedFiles,
        };
      case 'coshh':
        return {
          chemical_name: formData.chemical_name.trim(),
          storage_requirements: formData.storage_requirements,
          exposure_limits: formData.exposure_limits,
          sds_expiry_date: formData.sds_expiry_date || null,
          sds_file_path: attachedFiles[0]?.path || null,
        };
      case 'hazard':
        return {
          title,
          description: formData.description,
          location_details: formData.location_details,
          priority: formData.priority,
          images: attachedFiles,
        };
      case 'method':
        return { title, responsibilities: formData.responsibilities, attachments: attachedFiles };
    }
  };

  const nameIsMissing = () => {
    if ((dialogType === 'coshh' ? formData.chemical_name : formData.title).trim()) return false;
    toast({
      title: dialogType === 'coshh' ? 'Chemical name is needed' : 'Title is needed',
      description: `Please enter a ${dialogType === 'coshh' ? 'chemical name' : 'title'} before saving.`,
      variant: 'destructive',
    });
    return true;
  };

  const handleUpdate = async () => {
    if (!selectedItem || saving || nameIsMissing()) return;
    setSaving(true);
    try {
      const changes = formColumns(dialogType);
      if (dialogType === 'hazard') changes.resolution_notes = formData.resolution_notes || null;
      await updateRecord(RISK_KINDS[dialogType].table, selectedItem.id, changes);
      // The files taken off the record can go now that the change is saved.
      const kept = new Set(attachedFiles.map(f => f.path));
      const removed = getFilesColumn(selectedItem, dialogType).map(f => f.path).filter(path => !kept.has(path));
      if (removed.length) await supabase.storage.from('documents').remove(removed);
      toast({ title: "Success", description: "Updated successfully" });
      setShowEditDialog(false);
      setSelectedItem(null);
      setAttachedFiles([]);
      fetchData();
    } catch (error) {
      toast({ title: "Error", description: changeErrorMessage(error, 'Could not save the changes'), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteRecord(RISK_KINDS[deleteConfirm.type].table, deleteConfirm.id);
      toast({ title: "Success", description: "Deleted successfully" });
      setDeleteConfirm(null);
      fetchData();
    } catch (error) {
      toast({ title: "Error", description: changeErrorMessage(error, 'Could not delete'), variant: "destructive" });
    }
  };

  const updateStatus = async (item: any, kind: RiskKind, status: string) => {
    if (saving) return;
    setSaving(true);
    try {
      const changes: Record<string, unknown> = { status };
      if (kind === 'hazard') {
        changes.resolved_at = status === 'resolved' || status === 'closed' ? item.resolved_at || new Date().toISOString() : null;
      }
      await updateRecord(RISK_KINDS[kind].table, item.id, changes);
      setSelectedItem((prev: any) => (prev?.id === item.id ? { ...prev, ...changes } : prev));
      toast({ title: 'Status updated', description: `Now ${safetyLabel(status, RISK_STATUSES[kind])}.` });
      fetchData();
    } catch (error) {
      toast({ title: "Error", description: changeErrorMessage(error, 'Could not change the status'), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async () => {
    if (saving || nameIsMissing()) return;
    setSaving(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();

      let orgId: string | null = null;
      let branchId: string | null = null;
      if (picksBranch) {
        orgId = selectedOrg;
        branchId = selectedBranch;
      } else if (user?.role === 'hr') {
        orgId = user.organizationId || null;
        branchId = user.branchId || null;
      } else {
        const { data: profile } = await supabase.from('profiles').select('organization_id, branch_id').eq('id', authUser?.id).single();
        orgId = profile?.organization_id || user?.organizationId || null;
        branchId = profile?.branch_id || user?.branchId || null;
      }
      if (!orgId || !branchId) {
        toast({ title: "Error", description: picksBranch ? "Please select organization and branch" : "Organization or branch not configured", variant: "destructive" });
        return;
      }

      const { error } = await (supabase.from(RISK_KINDS[dialogType].table as any) as any).insert({
        ...formColumns(dialogType),
        organization_id: orgId,
        branch_id: branchId,
        [dialogType === 'hazard' ? 'reported_by' : 'created_by']: authUser?.id,
      });
      if (error) throw error;
      toast({ title: "Success", description: "Created successfully" });
      setShowCreateDialog(false);
      setAttachedFiles([]);
      fetchData();
    } catch (error) {
      toast({ title: "Error", description: changeErrorMessage(error, 'Failed to create'), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const getRiskBadgeColor = (level: string) => {
    switch (level) {
      case 'high': return 'bg-destructive text-destructive-foreground';
      case 'medium': return 'bg-amber-500 text-white';
      case 'low': return 'bg-green-500 text-white';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'approved':
      case 'completed':
      case 'resolved':
      case 'active':
      case 'distributed': return 'bg-green-500 text-white';
      case 'review':
      case 'under_review':
      case 'investigating': return 'bg-amber-500 text-white';
      case 'actions_assigned': return 'bg-purple-500 text-white';
      case 'submitted':
      case 'reported': return 'bg-blue-500 text-white';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const riskModules = [
    { icon: FileText, title: "Risk Assessments", key: 'risk-assessments', count: records.risk.length, gradient: "from-primary to-accent" },
    { icon: AlertTriangle, title: "COSHH Assessments", key: 'coshh', count: records.coshh.length, gradient: "from-accent to-primary" },
    { icon: AlertCircle, title: "Hazard Reports", key: 'hazards', count: records.hazard.length, gradient: "from-primary/80 to-accent/80" },
    { icon: Clipboard, title: "Method Statements", key: 'methods', count: records.method.length, gradient: "from-accent/80 to-primary/80" }
  ];

  const printItem = (item: any, kind: RiskKind) => {
    const opened = openPrintWindow(buildRiskHtml(item, kind, {
      organization: organizationName(item.organization_id),
      branch: branchName(item.branch_id),
      person: people[item.reported_by || item.created_by],
      printedOn: new Date(),
    }));
    if (!opened) toast({ title: 'Pop-up blocked', description: 'Please allow pop-ups to print.', variant: 'destructive' });
  };

  const text = (key: keyof RiskForm, label: string, required = false) => (
    <div className="space-y-2">
      <Label htmlFor={`risk-${key}`}>{label}{required ? ' *' : ''}</Label>
      <Input id={`risk-${key}`} value={formData[key]} onChange={(e) => setFormData({ ...formData, [key]: e.target.value })} />
    </div>
  );
  const longText = (key: keyof RiskForm, label: string) => (
    <div className="space-y-2">
      <Label htmlFor={`risk-${key}`}>{label}</Label>
      <Textarea id={`risk-${key}`} rows={6} className="min-h-[120px]" value={formData[key]} onChange={(e) => setFormData({ ...formData, [key]: e.target.value })} />
    </div>
  );
  const dateField = (key: keyof RiskForm, label: string) => (
    <div className="space-y-2">
      <Label htmlFor={`risk-${key}`}>{label}</Label>
      <Input id={`risk-${key}`} type="date" value={formData[key]} onChange={(e) => setFormData({ ...formData, [key]: e.target.value })} />
    </div>
  );
  const levelField = (key: 'risk_level' | 'priority', label: string) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={formData[key]} onValueChange={(v) => setFormData({ ...formData, [key]: v })}>
        <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{LEVELS.map(level => <SelectItem key={level} value={level}>{safetyLabel(level)}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  /** The same questions when creating and when editing. */
  const renderFields = (isEdit: boolean) => (
    <>
      {dialogType === 'risk' && (
        <>
          {text('title', 'Title', true)}
          {longText('description', 'Description')}
          {longText('hazard_description', 'Hazard Description')}
          {longText('control_measures', 'Control Measures')}
          {dateField('review_date', 'Review Date')}
          {levelField('risk_level', 'Risk Level')}
        </>
      )}
      {dialogType === 'coshh' && (
        <>
          {text('chemical_name', 'Chemical Name', true)}
          {longText('storage_requirements', 'Storage Requirements')}
          {text('exposure_limits', 'Exposure Limits')}
          {dateField('sds_expiry_date', 'SDS Expiry Date')}
        </>
      )}
      {dialogType === 'hazard' && (
        <>
          {text('title', 'Title', true)}
          {longText('description', 'Description')}
          {text('location_details', 'Location')}
          {levelField('priority', 'Priority')}
          {isEdit && longText('resolution_notes', 'Resolution Notes')}
        </>
      )}
      {dialogType === 'method' && (
        <>
          {text('title', 'Title', true)}
          {longText('responsibilities', 'Responsibilities')}
        </>
      )}
    </>
  );

  const q = searchTerm.trim().toLowerCase();
  const matchesSearch = (item: any, kind: RiskKind) => !q || [
    item.title, item.chemical_name, item.description, item.hazard_description, item.location_details,
    safetyLabel(item.risk_level || item.priority), safetyLabel(item.status, RISK_STATUSES[kind]), branchName(item.branch_id),
  ].some(v => typeof v === 'string' && v.toLowerCase().includes(q));

  const day = (date?: string | null) => (date ? format(new Date(date), 'PPP') : '-');

  const renderRecords = (kind: RiskKind) => {
    const rows = records[kind].filter(item => matchesSearch(item, kind));
    const level = kind === 'risk' ? 'Risk Level' : kind === 'hazard' ? 'Priority' : '';
    const date = kind === 'risk' ? 'Review Date' : kind === 'coshh' ? 'SDS Expiry' : kind === 'hazard' ? 'Reported' : '';
    const columns = 4 + (canFilter ? 1 : 0) + (level ? 1 : 0) + (date ? 1 : 0);
    if (loadFailed) return <Card><LoadError what="the risk records" onRetry={fetchData} /></Card>;
    if (isLoading && rows.length === 0) return <Card className="flex items-center justify-center h-40"><NizaLoaderInline /></Card>;
    return (
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            <TableHead>{kind === 'coshh' ? 'Chemical Name' : 'Title'}</TableHead>
            {canFilter && <TableHead>Branch</TableHead>}
            {level && <TableHead>{level}</TableHead>}
            <TableHead>Status</TableHead>
            <TableHead>{kind === 'coshh' ? 'SDS' : 'Files'}</TableHead>
            {date && <TableHead>{date}</TableHead>}
            <TableHead>Actions</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow><TableCell colSpan={columns} className="text-center py-8 text-muted-foreground">
                {q ? 'Nothing matches your search' : `No ${RISK_KINDS[kind].noun}s found`}
              </TableCell></TableRow>
            ) : rows.map(item => {
              const name = item.title || item.chemical_name || 'Untitled';
              const files = getFilesColumn(item, kind).length;
              return (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{name}</TableCell>
                  {canFilter && <TableCell>{branchName(item.branch_id) || '-'}</TableCell>}
                  {level && <TableCell><Badge className={getRiskBadgeColor(item.risk_level || item.priority)}>{safetyLabel(item.risk_level || item.priority)}</Badge></TableCell>}
                  <TableCell><Badge className={getStatusBadgeColor(item.status)}>{safetyLabel(item.status, RISK_STATUSES[kind])}</Badge></TableCell>
                  <TableCell>{files > 0 && (<div className="flex items-center gap-1 text-muted-foreground"><Paperclip className="h-4 w-4" /><span className="text-sm">{files}</span></div>)}</TableCell>
                  {date && <TableCell>{day(kind === 'risk' ? item.review_date : kind === 'coshh' ? item.sds_expiry_date : item.created_at)}</TableCell>}
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" title="View" aria-label="View" onClick={() => openViewDialog(item, kind)}><Eye className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" title="Print" aria-label="Print" onClick={() => printItem(item, kind)}><Printer className="h-4 w-4" /></Button>
                      {isAdmin && <Button variant="ghost" size="icon" title="Edit" aria-label="Edit" onClick={() => openEditDialog(item, kind)}><Edit className="h-4 w-4" /></Button>}
                      {isAdmin && <Button variant="ghost" size="icon" title="Delete" aria-label="Delete" className="text-destructive hover:text-destructive" onClick={() => setDeleteConfirm({ type: kind, id: item.id, name })}><Trash2 className="h-4 w-4" /></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    );
  };

  const viewText = (label: string, value?: string | null, strong = false) => (
    <div>
      <Label className="text-muted-foreground">{label}</Label>
      <p className={`mt-1 whitespace-pre-wrap break-words ${strong ? 'font-medium' : ''}`}>{value || '-'}</p>
    </div>
  );

  const renderFileAttachmentForm = () => {
    const labels: Record<string, string> = {
      risk: 'Evidence Files',
      coshh: 'Safety Data Sheet (SDS)',
      hazard: 'Photos/Evidence',
      method: 'Supporting Documents',
    };
    return (
      <FileAttachment
        files={attachedFiles}
        onFilesChange={setAttachedFiles}
        bucket="documents"
        folderPath={`safety/${dialogType}`}
        maxFiles={dialogType === 'coshh' ? 1 : 10}
        label={labels[dialogType]}
        accept="*/*"
        savedFiles={showEditDialog && selectedItem ? getFilesColumn(selectedItem, dialogType) : undefined}
      />
    );
  };

  const createDialogBranches = branches.filter(b => b.organization_id === selectedOrg);

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Risk Management</h1>
        <p className="text-muted-foreground">Identify, assess, and control workplace risks</p>
      </div>

      {/* Org/Branch Filter - visible to super_admin and HR only */}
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
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {riskModules.map((module) => (
          <Card 
            key={module.key}
            className={`p-4 cursor-pointer group border-border hover:border-primary/50 transition-all ${activeTab === module.key ? 'border-primary' : ''}`}
            onClick={() => setActiveTab(module.key)}
          >
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${module.gradient} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
                <module.icon className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">{module.title}</h3>
                <p className="text-2xl font-bold text-primary">{module.count}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between mb-6">
        <div className="relative w-64">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
        </div>
        {canCreate(TAB_KIND[activeTab]) && (
          <Button onClick={() => openCreateDialog(TAB_KIND[activeTab])} className="bg-gradient-to-r from-primary to-accent hover:opacity-90">
            <Plus className="h-4 w-4 mr-2" />New {RISK_KINDS[TAB_KIND[activeTab]].label}
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="risk-assessments">Risk Assessments</TabsTrigger>
          <TabsTrigger value="coshh">COSHH</TabsTrigger>
          <TabsTrigger value="hazards">Hazards</TabsTrigger>
          <TabsTrigger value="methods">Method Statements</TabsTrigger>
        </TabsList>

        <TabsContent value="risk-assessments">{renderRecords('risk')}</TabsContent>
        <TabsContent value="coshh">{renderRecords('coshh')}</TabsContent>
        <TabsContent value="hazards">{renderRecords('hazard')}</TabsContent>
        <TabsContent value="methods">{renderRecords('method')}</TabsContent>
      </Tabs>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New {RISK_KINDS[dialogType].label}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Org/Branch for super admin and HR */}
            {picksBranch && (
              <>
                <div className="space-y-2">
                  <Label>Organization *</Label>
                  <Select value={selectedOrg} onValueChange={(v) => { setSelectedOrg(v); setSelectedBranch(''); }}>
                    <SelectTrigger aria-label="Organization"><SelectValue placeholder="Select organization" /></SelectTrigger>
                    <SelectContent>{organizations.map(org => <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Branch *</Label>
                  <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={!selectedOrg}>
                    <SelectTrigger aria-label="Branch"><SelectValue placeholder="Select branch" /></SelectTrigger>
                    <SelectContent>{createDialogBranches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </>
            )}

            {renderFields(false)}

            {renderFileAttachmentForm()}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? 'Saving...' : 'Create'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 pr-8">
              <span>{RISK_KINDS[dialogType].label}</span>
              {selectedItem && (
                <Button variant="outline" size="sm" onClick={() => printItem(selectedItem, dialogType)}>
                  <Printer className="h-4 w-4 mr-1" /> Print
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <div className="space-y-4 py-4">
              {viewText(dialogType === 'coshh' ? 'Chemical Name' : 'Title', selectedItem.title || selectedItem.chemical_name, true)}
              {dialogType === 'risk' && (
                <>
                  {viewText('Description', selectedItem.description)}
                  {viewText('Hazard Description', selectedItem.hazard_description)}
                  {viewText('Control Measures', selectedItem.control_measures)}
                  <div className="grid grid-cols-2 gap-4">
                    <div><Label className="text-muted-foreground block">Risk Level</Label><Badge className={`mt-1 ${getRiskBadgeColor(selectedItem.risk_level)}`}>{safetyLabel(selectedItem.risk_level)}</Badge></div>
                    {viewText('Review Date', selectedItem.review_date ? day(selectedItem.review_date) : 'Not set')}
                  </div>
                </>
              )}
              {dialogType === 'coshh' && (
                <>
                  {viewText('Storage Requirements', selectedItem.storage_requirements)}
                  {viewText('Exposure Limits', selectedItem.exposure_limits)}
                  {viewText('SDS Expiry Date', selectedItem.sds_expiry_date ? day(selectedItem.sds_expiry_date) : 'Not set')}
                </>
              )}
              {dialogType === 'hazard' && (
                <>
                  {viewText('Description', selectedItem.description)}
                  {viewText('Location', selectedItem.location_details)}
                  <div><Label className="text-muted-foreground block">Priority</Label><Badge className={`mt-1 ${getRiskBadgeColor(selectedItem.priority)}`}>{safetyLabel(selectedItem.priority)}</Badge></div>
                  {selectedItem.resolution_notes && viewText('Resolution Notes', selectedItem.resolution_notes)}
                  {selectedItem.resolved_at && viewText('Resolved On', day(selectedItem.resolved_at))}
                </>
              )}
              {dialogType === 'method' && viewText('Responsibilities', selectedItem.responsibilities)}
              <div className="grid grid-cols-2 gap-4">
                {viewText('Branch', branchName(selectedItem.branch_id))}
                {viewText(dialogType === 'hazard' ? 'Reported By' : 'Created By', people[selectedItem.reported_by || selectedItem.created_by])}
              </div>
              <div className="space-y-1">
                <Label className="text-muted-foreground block">Status</Label>
                {isAdmin ? (
                  <Select value={selectedItem.status || undefined} onValueChange={(v) => updateStatus(selectedItem, dialogType, v)} disabled={saving}>
                    <SelectTrigger aria-label="Status"><SelectValue placeholder="Set a status" /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(RISK_STATUSES[dialogType]).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge className={getStatusBadgeColor(selectedItem.status)}>{safetyLabel(selectedItem.status, RISK_STATUSES[dialogType])}</Badge>
                )}
              </div>
              {/* Files */}
              {getFilesColumn(selectedItem, dialogType).length > 0 && (
                <div>
                  <Label className="text-muted-foreground">Attached Files</Label>
                  <div className="mt-2 space-y-2">
                    <FileViewer files={getFilesColumn(selectedItem, dialogType)} bucket="documents" />
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit {RISK_KINDS[dialogType].label}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            {renderFields(true)}
            {renderFileAttachmentForm()}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteConfirm?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
