import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import LoadError from '@/components/shared/LoadError';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { loadPeopleNames, useSafetyPlaces } from '@/hooks/useSafetyPlaces';
import {
  applySafetyScope, BODY_PARTS, INCIDENT_STATUSES, INCIDENT_TYPES, INJURY_TYPES, SEVERITIES, safetyFiles, safetyLabel,
  type SafetyFile,
} from '@/lib/nizaSafe';
import { buildIncidentHtml, openPrintWindow } from '@/lib/safetyPrint';
import ConfirmDeleteButton from '@/components/shared/ConfirmDeleteButton';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import { logActivity } from '@/hooks/useActivityLogs';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, Info, Plus, Search, Eye, Edit, Calendar, Paperclip, Printer } from "lucide-react";
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { cn } from '@/lib/utils';
import { FileAttachment, FileViewer } from '@/components/shared/FileAttachment';
import { OrgBranchFilter } from '@/components/filters/OrgBranchFilter';
import { isAdminOrHR } from '@/lib/roles';
import { fetchAllPages } from '@/lib/supabasePagination';

const buildEmptyForm = (defaultType: string) => ({
  title: '',
  description: '',
  incident_type: defaultType,
  incident_date: new Date(),
  incident_time: '',
  reported_datetime: '',
  location_details: '',
  person_type: 'employee',
  person_type_other: '',
  victim_name: '',
  victim_address: '',
  victim_phone: '',
  victim_email: '',
  victim_job_title: '',
  injury_type: '',
  body_part_injured: '',
  severity: 'minor',
  nature_of_injuries: '',
  action_first_aid: false,
  action_ambulance: false,
  action_hospital: false,
  action_police: false,
  action_other: false,
  action_other_text: '',
  witness1_name: '',
  witness1_contact: '',
  witness2_name: '',
  witness2_contact: '',
  prevention_actions: '',
  immediate_action: '',
  completed_by: '',
  completed_signature: '',
  completed_date: '',
  approved_by_name: '',
  approved_by_position: '',
  approved_date: '',
  first_aid_given: false,
  first_aider_name: '',
  hospital_attended: false,
  reported_to_riddor: false,
  witness_names: '',
});

const REFRESH_PARAMS = { replace: true };

export default function IncidentManagement() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<any>(null);
  // The home page links straight to a tab, a search or a new report.
  const [params, setParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(params.get('tab') === 'incidents' ? 'incidents' : 'accidents');
  const [searchTerm, setSearchTerm] = useState(params.get('search') || '');

  const [editing, setEditing] = useState<any>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [people, setPeople] = useState<Record<string, string>>({});

  // Organizations and branches for filter + create dialog
  const { organizations, branches, organizationName, branchName } = useSafetyPlaces();
  const [selectedOrg, setSelectedOrg] = useState<string>('');
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  
  // Page-level filter
  const [viewMode, setViewMode] = useState<'all' | 'organization' | 'branch'>('all');
  const [filterOrg, setFilterOrg] = useState('');
  const [filterBranch, setFilterBranch] = useState('');
  const canFilter = isAdminOrHR(user);
  const canChangeStatus = canFilter || user?.role === 'manager';
  // The store is chosen in the form, unless the account belongs to a single one.
  const picksBranch = user?.role === 'super_admin' || (user?.role === 'hr' && (!user.branchId || (user.branchIds?.length || 0) > 1 || user.hrAccessLevel !== 'branch'));

  const [formData, setFormData] = useState(() => buildEmptyForm('accident'));

  const [attachedFiles, setAttachedFiles] = useState<SafetyFile[]>([]);

  useEffect(() => {
    if (user?.role === 'manager') {
      setViewMode('branch');
      if (user.organizationId) setFilterOrg(user.organizationId);
      if (user.branchId) setFilterBranch(user.branchId);
    }
  }, [user]);

  useEffect(() => {
    fetchIncidents();
  }, [user, viewMode, filterOrg, filterBranch]);

  const handleDeleteIncident = async (item: { id: string; title: string; incident_type: string; incident_date: string; organization_id: string; branch_id: string }) => {
    await deleteRecord('incidents', item.id);
    if (user) {
      await logActivity({
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        activityType: 'incident_deleted',
        activityCategory: 'safety',
        title: 'Incident record deleted',
        description: `${user.name} deleted "${item.title}" (${item.incident_type}, ${item.incident_date})`,
        organizationId: item.organization_id,
        branchId: item.branch_id,
      });
    }
    fetchIncidents();
  };

  const latestLoad = useRef(0);
  const fetchIncidents = async () => {
    if (!user) return;
    const load = ++latestLoad.current;
    setIsLoading(true);
    try {
      const data = await fetchAllPages<any>((from, to) =>
        applySafetyScope(
          supabase.from('incidents').select('*').order('created_at', { ascending: false }).order('id'),
          user,
          { viewMode, org: filterOrg, branch: filterBranch },
        ).range(from, to)
      );
      // A slower answer for an earlier filter must not replace this one.
      if (load !== latestLoad.current) return;
      setIncidents(data);
      setLoadFailed(false);
      const names = await loadPeopleNames(data.map(i => i.reported_by));
      if (load === latestLoad.current) setPeople(names);
    } catch (error) {
      console.error('Error fetching incidents:', error);
      if (load === latestLoad.current) setLoadFailed(true);
    } finally {
      if (load === latestLoad.current) setIsLoading(false);
    }
  };

  const [saving, setSaving] = useState(false);
  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      const title = formData.title.trim();
      if (!title) {
        toast({ title: 'Title is needed', description: 'Please enter a title for this report.', variant: 'destructive' });
        return;
      }
      if (!editing && formData.incident_type === 'accident' && (!formData.victim_name.trim() || !formData.injury_type)) {
        toast({ title: 'Details are missing', description: 'Please enter the injured person\'s full name and the type of injury.', variant: 'destructive' });
        return;
      }

      let orgId: string | null = null;
      let branchId: string | null = null;

      if (picksBranch) {
        orgId = selectedOrg;
        branchId = selectedBranch;
      } else if (editing) {
        // Editing never moves a report to the editor's own store.
        orgId = editing.organization_id;
        branchId = editing.branch_id;
      } else if (user?.role === 'hr') {
        orgId = user.organizationId || null;
        branchId = user.branchId || null;
      } else {
        const { data: profile } = await supabase
          .from('profiles')
          .select('organization_id, branch_id')
          .eq('id', authUser?.id)
          .single();
        orgId = profile?.organization_id || user?.organizationId || null;
        branchId = profile?.branch_id || user?.branchId || null;
      }
      if (!orgId || !branchId) {
        toast({
          title: 'Error',
          description: picksBranch ? 'Please select organization and branch' : 'Organization or branch not configured for your profile',
          variant: 'destructive',
        });
        return;
      }

      const incidentPayload = {
        title,
        description: formData.description,
        incident_type: formData.incident_type,
        incident_date: formData.incident_date.toISOString(),
        location_details: formData.location_details,
        victim_name: formData.victim_name,
        injury_type: formData.injury_type,
        organization_id: orgId,
        branch_id: branchId,
        images: attachedFiles as unknown as null,
        medical_documents: {
          ...(editing?.medical_documents || {}),
          incident_time: formData.incident_time,
          reported_datetime: formData.reported_datetime,
          person_type: formData.person_type,
          person_type_other: formData.person_type_other,
          victim_address: formData.victim_address,
          victim_phone: formData.victim_phone,
          victim_email: formData.victim_email,
          victim_job_title: formData.victim_job_title,
          body_part_injured: formData.body_part_injured,
          severity: formData.severity,
          nature_of_injuries: formData.nature_of_injuries,
          immediate_action: formData.immediate_action,
          action_first_aid: formData.action_first_aid,
          action_ambulance: formData.action_ambulance,
          action_hospital: formData.action_hospital,
          action_police: formData.action_police,
          action_other: formData.action_other,
          action_other_text: formData.action_other_text,
          witness1_name: formData.witness1_name,
          witness1_contact: formData.witness1_contact,
          witness2_name: formData.witness2_name,
          witness2_contact: formData.witness2_contact,
          prevention_actions: formData.prevention_actions,
          completed_by: formData.completed_by,
          completed_signature: formData.completed_signature,
          completed_date: formData.completed_date,
          approved_by_name: formData.approved_by_name,
          approved_by_position: formData.approved_by_position,
          approved_date: formData.approved_date,
          witness_names: formData.witness_names,
          first_aid_given: formData.first_aid_given,
          first_aider_name: formData.first_aider_name,
          hospital_attended: formData.hospital_attended,
          reported_to_riddor: formData.reported_to_riddor,
        } as unknown as null,
      };

      if (editing) {
        await updateRecord('incidents', editing.id, incidentPayload);
        // The files taken off the report can go now that the change is saved.
        const kept = new Set(attachedFiles.map(f => f.path));
        const removed = safetyFiles(editing.images).map(f => f.path).filter(path => !kept.has(path));
        if (removed.length) await supabase.storage.from('documents').remove(removed);
      } else {
        const { error } = await supabase.from('incidents').insert([{ ...incidentPayload, reported_by: authUser?.id ?? '' }]);
        if (error) throw error;
      }

      toast({ title: "Success", description: editing ? "Report updated successfully" : "Incident reported successfully" });
      setShowCreateDialog(false);
      setAttachedFiles([]);
      setEditing(null);
      fetchIncidents();
    } catch (error: unknown) {
      const message = changeErrorMessage(error, 'Could not save the report');
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const openCreateDialog = () => {
    setFormData(buildEmptyForm(activeTab === 'accidents' ? 'accident' : 'near_miss'));
    setAttachedFiles([]);
    setSelectedOrg(organizations.length === 1 ? organizations[0].id : '');
    setSelectedBranch('');
    setEditing(null);
    setShowCreateDialog(true);
  };

  useEffect(() => {
    if (params.get('new')) openCreateDialog();
    if (params.size) setParams({}, REFRESH_PARAMS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [savingStatus, setSavingStatus] = useState(false);
  const changeStatus = async (incident: any, status: string) => {
    setSavingStatus(true);
    try {
      const closed = status === 'closed';
      const changes = { status, closed_by: closed ? user?.id : null, closed_at: closed ? new Date().toISOString() : null };
      await updateRecord('incidents', incident.id, changes);
      setSelectedIncident((prev: any) => (prev?.id === incident.id ? { ...prev, ...changes } : prev));
      setIncidents((prev: any[]) => prev.map(i => (i.id === incident.id ? { ...i, ...changes } : i)));
      toast({ title: closed ? 'Incident closed' : 'Status updated', description: `"${incident.title}" is now ${safetyLabel(status, INCIDENT_STATUSES)}.` });
    } catch (error) {
      toast({ title: 'Error', description: changeErrorMessage(error, 'Could not change the status'), variant: 'destructive' });
    } finally {
      setSavingStatus(false);
    }
  };

  const openViewDialog = (incident: any) => {
    setSelectedIncident(incident);
    setShowViewDialog(true);
  };

  const printIncident = (incident: any) => {
    if (!incident) return;
    const opened = openPrintWindow(buildIncidentHtml(incident, {
      organization: organizationName(incident.organization_id),
      branch: branchName(incident.branch_id),
      person: people[incident.reported_by],
      printedOn: new Date(),
    }));
    if (!opened) toast({ title: 'Pop-up blocked', description: 'Please allow pop-ups to print.', variant: 'destructive' });
  };

  const openEditDialog = (incident: any) => {
    const md: any = incident.medical_documents || {};
    setFormData({
      ...buildEmptyForm(incident.incident_type || 'accident'),
      title: incident.title || '',
      description: incident.description || '',
      incident_type: incident.incident_type || 'accident',
      incident_date: new Date(incident.incident_date),
      incident_time: md.incident_time || '',
      reported_datetime: md.reported_datetime || '',
      location_details: incident.location_details || '',
      person_type: md.person_type || 'employee',
      person_type_other: md.person_type_other || '',
      victim_name: incident.victim_name || '',
      victim_address: md.victim_address || '',
      victim_phone: md.victim_phone || '',
      victim_email: md.victim_email || '',
      victim_job_title: md.victim_job_title || '',
      injury_type: incident.injury_type || '',
      body_part_injured: md.body_part_injured || '',
      severity: md.severity || 'minor',
      nature_of_injuries: md.nature_of_injuries || '',
      action_first_aid: !!md.action_first_aid,
      action_ambulance: !!md.action_ambulance,
      action_hospital: !!md.action_hospital,
      action_police: !!md.action_police,
      action_other: !!md.action_other,
      action_other_text: md.action_other_text || '',
      witness1_name: md.witness1_name || '',
      witness1_contact: md.witness1_contact || '',
      witness2_name: md.witness2_name || '',
      witness2_contact: md.witness2_contact || '',
      prevention_actions: md.prevention_actions || '',
      immediate_action: md.immediate_action || '',
      completed_by: md.completed_by || '',
      completed_signature: md.completed_signature || '',
      completed_date: md.completed_date || '',
      approved_by_name: md.approved_by_name || '',
      approved_by_position: md.approved_by_position || '',
      approved_date: md.approved_date || '',
      first_aid_given: !!md.first_aid_given,
      first_aider_name: md.first_aider_name || '',
      hospital_attended: !!md.hospital_attended,
      reported_to_riddor: !!md.reported_to_riddor,
      witness_names: md.witness_names || '',
    });
    setAttachedFiles(safetyFiles(incident.images));
    setSelectedOrg(incident.organization_id || '');
    setSelectedBranch(incident.branch_id || '');
    setEditing(incident);
    setShowCreateDialog(true);
  };

  const q = searchTerm.trim().toLowerCase();
  const matchesSearch = (i: any) => {
    if (!q) return true;
    const md = (i.medical_documents || {}) as any;
    return [
      i.title, i.description, i.location_details, safetyLabel(i.status, INCIDENT_STATUSES), safetyLabel(i.incident_type, INCIDENT_TYPES),
      i.victim_name, safetyLabel(i.injury_type, INJURY_TYPES), safetyLabel(md.severity, SEVERITIES),
      md.witness1_name, md.witness2_name, md.witness_names, branchName(i.branch_id), people[i.reported_by],
      format(new Date(i.incident_date), 'PPP'), format(new Date(i.incident_date), 'dd/MM/yyyy'),
    ].some((v: any) => typeof v === 'string' && v.toLowerCase().includes(q));
  };
  const searchedIncidents = incidents.filter(matchesSearch);
  const accidents = searchedIncidents.filter(i => i.incident_type === 'accident');
  const nearMisses = searchedIncidents.filter(i => i.incident_type === 'near_miss');

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'closed': return 'bg-green-500 text-white';
      case 'investigation': return 'bg-amber-500 text-white';
      case 'actions_taken': return 'bg-purple-500 text-white';
      case 'reported': return 'bg-blue-500 text-white';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  // Everything the form asks for, so the screen and the printout show the same report.
  const extraDetails = (incident: any): [string, string][] => {
    const md = (incident.medical_documents || {}) as any;
    const actions = [
      md.action_first_aid && 'First Aid',
      md.action_ambulance && 'Ambulance Called',
      md.action_hospital && 'Hospital',
      md.action_police && 'Police',
      md.action_other && (md.action_other_text ? `Other: ${md.action_other_text}` : 'Other'),
    ].filter(Boolean).join(', ');
    const day = (value?: string) => (value ? format(new Date(`${value}T12:00:00`), 'PPP') : '');
    const rows: [string, string | undefined][] = [
      ['Time', md.incident_time],
      ['Date and Time Reported', md.reported_datetime ? format(new Date(md.reported_datetime), 'PPP p') : ''],
      ['Person Type', md.person_type === 'other' && md.person_type_other ? `Other: ${md.person_type_other}` : safetyLabel(md.person_type)],
      ['Job Title', md.victim_job_title],
      ['Address', md.victim_address],
      ['Phone', md.victim_phone],
      ['Email', md.victim_email],
      ['Body Part Injured', safetyLabel(md.body_part_injured, BODY_PARTS)],
      ['Severity', safetyLabel(md.severity, SEVERITIES)],
      ['Nature and Extent of Injuries', md.nature_of_injuries],
      ['Action Taken', actions],
      ['Immediate Action Taken', md.immediate_action],
      ['First Aid Given', md.first_aid_given ? (md.first_aider_name ? `Yes, by ${md.first_aider_name}` : 'Yes') : ''],
      ['Hospital / A&E Attended', md.hospital_attended ? 'Yes' : ''],
      ['Reportable under RIDDOR', md.reported_to_riddor ? 'Yes' : ''],
      ['Witness 1', [md.witness1_name, md.witness1_contact].filter(Boolean).join(', ')],
      ['Witness 2', [md.witness2_name, md.witness2_contact].filter(Boolean).join(', ')],
      ['Other Witnesses', md.witness_names],
      ['Actions That Could Have Prevented This', md.prevention_actions],
      ['Form Completed By', [md.completed_by, day(md.completed_date)].filter(Boolean).join(', ')],
      ['Signed As', md.completed_signature],
      ['Approved By', [md.approved_by_name, md.approved_by_position, day(md.approved_date)].filter(Boolean).join(', ')],
    ];
    return rows.filter((row): row is [string, string] => !!row[1]);
  };

  const renderRecords = (rows: any[], type: 'accident' | 'near_miss') => (
    <Card className="overflow-x-auto">
      {loadFailed ? (
        <LoadError what="the reports" onRetry={fetchIncidents} />
      ) : isLoading && incidents.length === 0 ? (
        <div className="flex items-center justify-center h-40"><NizaLoaderInline /></div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Date</TableHead>
              {canFilter && <TableHead>Branch</TableHead>}
              <TableHead>{type === 'accident' ? 'Person Injured' : 'Location'}</TableHead>
              <TableHead>Files</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canFilter ? 7 : 6} className="text-center py-8 text-muted-foreground">
                  {q ? 'Nothing matches your search' : type === 'accident' ? 'No accidents reported' : 'No incidents reported'}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.title || 'Untitled'}</TableCell>
                  <TableCell>{format(new Date(item.incident_date), 'PPP')}</TableCell>
                  {canFilter && <TableCell>{branchName(item.branch_id) || '-'}</TableCell>}
                  <TableCell>{(type === 'accident' ? item.victim_name : item.location_details) || '-'}</TableCell>
                  <TableCell>
                    {safetyFiles(item.images).length > 0 && (
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Paperclip className="h-4 w-4" />
                        <span className="text-sm">{safetyFiles(item.images).length}</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusBadgeColor(item.status)}>{safetyLabel(item.status, INCIDENT_STATUSES)}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" title="View" aria-label="View" onClick={() => openViewDialog(item)}><Eye className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" title="Print" aria-label="Print" onClick={() => printIncident(item)}><Printer className="h-4 w-4" /></Button>
                      {canChangeStatus && <Button variant="ghost" size="icon" title="Edit" aria-label="Edit" onClick={() => openEditDialog(item)}><Edit className="h-4 w-4" /></Button>}
                      {canFilter && (
                        <ConfirmDeleteButton
                          label="Delete record"
                          title="Delete this record?"
                          description={`"${item.title}" will be permanently removed. Accident records normally have to be kept for at least 3 years: only delete an entry made by mistake.`}
                          successMessage="Record deleted"
                          onConfirm={() => handleDeleteIncident(item)}
                        />
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}
    </Card>
  );

  const incidentTypes = [
    {
      icon: AlertTriangle,
      title: "Accidents",
      description: "Record and investigate workplace accidents thoroughly",
      gradient: "from-destructive to-destructive/70",
      count: accidents.length,
      key: 'accidents'
    },
    {
      icon: Info,
      title: "Incidents",
      description: "Track and analyze incidents to prevent future accidents",
      gradient: "from-accent to-primary",
      count: nearMisses.length,
      key: 'incidents'
    }
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Incident Management</h1>
        <p className="text-muted-foreground">Record, investigate, and learn from workplace incidents</p>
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
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {incidentTypes.map((incident) => (
          <Card 
            key={incident.key}
            className={`p-6 cursor-pointer group border-border hover:border-primary/50 transition-all ${activeTab === incident.key ? 'border-primary' : ''}`}
            onClick={() => setActiveTab(incident.key)}
          >
            <div className="flex items-center gap-4">
              <div className={`w-16 h-16 rounded-xl bg-gradient-to-br ${incident.gradient} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
                <incident.icon className="w-8 h-8 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold text-lg text-foreground group-hover:text-primary transition-colors">
                    {incident.title}
                  </h3>
                  <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                    {incident.count}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {incident.description}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between mb-6">
        <div className="relative w-64">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search incidents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button 
          onClick={openCreateDialog}
          className="bg-gradient-to-r from-primary to-accent hover:opacity-90"
        >
          <Plus className="h-4 w-4 mr-2" />
          Report Incident
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="accidents">Accidents ({accidents.length})</TabsTrigger>
          <TabsTrigger value="incidents">Incidents ({nearMisses.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="accidents">{renderRecords(accidents, 'accident')}</TabsContent>
        <TabsContent value="incidents">{renderRecords(nearMisses, 'near_miss')}</TabsContent>
      </Tabs>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit' : 'Report'} {formData.incident_type === 'accident' ? 'Accident' : 'Incident'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            {/* Organization and Branch selection for Super Admin and HR */}
            {picksBranch && (
              <>
                <div className="space-y-2">
                  <Label>Organization *</Label>
                  <Select value={selectedOrg} onValueChange={(v) => { setSelectedOrg(v); setSelectedBranch(''); }}>
                    <SelectTrigger aria-label="Organization"><SelectValue placeholder="Select organization" /></SelectTrigger>
                    <SelectContent>
                      {organizations.map((org) => (
                        <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Branch *</Label>
                  <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={!selectedOrg}>
                    <SelectTrigger aria-label="Branch"><SelectValue placeholder="Select branch" /></SelectTrigger>
                    <SelectContent>
                      {branches.filter(b => b.organization_id === selectedOrg).map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label>Incident Type</Label>
              <Select value={formData.incident_type} onValueChange={(v) => setFormData({ ...formData, incident_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(INCIDENT_TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="incident-title">Title *</Label>
              <Input
                id="incident-title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Enter incident title"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe what happened"
                rows={8}
                className="min-h-[160px] max-h-[50vh]"
              />

            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal")}>
                    <Calendar className="mr-2 h-4 w-4" />
                    {format(formData.incident_date, "PPP")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <CalendarComponent
                    mode="single"
                    selected={formData.incident_date}
                    onSelect={(date) => date && setFormData({ ...formData, incident_date: date })}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Location Details</Label>
              <Input
                value={formData.location_details}
                onChange={(e) => setFormData({ ...formData, location_details: e.target.value })}
                placeholder="Where did it happen?"
              />
            </div>
            {/* Time of Incident & Reported At */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Time of Incident</Label>
                <Input type="time" value={formData.incident_time} onChange={(e) => setFormData({ ...formData, incident_time: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Date &amp; Time Reported</Label>
                <Input type="datetime-local" value={formData.reported_datetime} onChange={(e) => setFormData({ ...formData, reported_datetime: e.target.value })} />
              </div>
            </div>

            {(formData.incident_type === 'accident' || formData.incident_type === 'near_miss') && (
              <>
                {/* Person Injured (detailed) */}
                <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
                  <h4 className="font-medium text-sm">{formData.incident_type === 'accident' ? 'Person Injured' : 'Person Involved'}</h4>
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <div className="flex flex-wrap gap-4">
                      {['employee', 'visitor', 'other'].map(t => (
                        <label key={t} className="flex items-center gap-2 cursor-pointer text-sm">
                          <input type="radio" name="person_type" checked={formData.person_type === t} onChange={() => setFormData({ ...formData, person_type: t })} />
                          {t.charAt(0).toUpperCase() + t.slice(1)}
                        </label>
                      ))}
                    </div>
                    {formData.person_type === 'other' && (
                      <Input placeholder="Specify..." value={formData.person_type_other} onChange={(e) => setFormData({ ...formData, person_type_other: e.target.value })} />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="incident-person">Full Name{formData.incident_type === 'accident' ? ' *' : ''}</Label>
                      <Input id="incident-person" value={formData.victim_name} onChange={(e) => setFormData({ ...formData, victim_name: e.target.value })} placeholder="Enter full name" />
                    </div>
                    <div className="space-y-2">
                      <Label>Job Title</Label>
                      <Input value={formData.victim_job_title} onChange={(e) => setFormData({ ...formData, victim_job_title: e.target.value })} placeholder="e.g., Sales Assistant" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Address</Label>
                    <Textarea value={formData.victim_address} onChange={(e) => setFormData({ ...formData, victim_address: e.target.value })} rows={2} placeholder="Home address" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input value={formData.victim_phone} onChange={(e) => setFormData({ ...formData, victim_phone: e.target.value })} placeholder="Phone number" />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input type="email" value={formData.victim_email} onChange={(e) => setFormData({ ...formData, victim_email: e.target.value })} placeholder="email@example.com" />
                    </div>
                  </div>
                </div>

                {/* Injury Details */}
                <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
                  <h4 className="font-medium text-sm">Injury Details</h4>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Type of Injury{formData.incident_type === 'accident' ? ' *' : ''}</Label>
                      <Select value={formData.injury_type} onValueChange={(v) => setFormData({ ...formData, injury_type: v })}>
                        <SelectTrigger><SelectValue placeholder="Select injury type" /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(INJURY_TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Body Part Injured</Label>
                      <Select value={formData.body_part_injured} onValueChange={(v) => setFormData({ ...formData, body_part_injured: v })}>
                        <SelectTrigger><SelectValue placeholder="Select body part" /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(BODY_PARTS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Severity</Label>
                    <Select value={formData.severity} onValueChange={(v) => setFormData({ ...formData, severity: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(SEVERITIES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* First Aid & Medical */}
                <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
                  <h4 className="font-medium text-sm">First Aid & Medical Treatment</h4>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="first_aid_given"
                      checked={formData.first_aid_given}
                      onCheckedChange={(checked) => setFormData({ ...formData, first_aid_given: !!checked })}
                    />
                    <Label htmlFor="first_aid_given" className="cursor-pointer">First aid was administered</Label>
                  </div>

                  {formData.first_aid_given && (
                    <div className="space-y-2">
                      <Label>First Aider Name</Label>
                      <Input
                        value={formData.first_aider_name}
                        onChange={(e) => setFormData({ ...formData, first_aider_name: e.target.value })}
                        placeholder="Name of person who provided first aid"
                      />
                    </div>
                  )}

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="hospital_attended"
                      checked={formData.hospital_attended}
                      onCheckedChange={(checked) => setFormData({ ...formData, hospital_attended: !!checked })}
                    />
                    <Label htmlFor="hospital_attended" className="cursor-pointer">Hospital / A&E attended</Label>
                  </div>
                </div>

                {/* Immediate Action & Witnesses */}
                <div className="space-y-2">
                  <Label>Immediate Action Taken</Label>
                  <Textarea
                    value={formData.immediate_action}
                    onChange={(e) => setFormData({ ...formData, immediate_action: e.target.value })}
                    placeholder="Describe what immediate actions were taken..."
                    rows={2}
                  />
                </div>

                {/* Nature of injuries */}
                <div className="space-y-2">
                  <Label>Nature &amp; Extent of Injuries</Label>
                  <Textarea value={formData.nature_of_injuries} onChange={(e) => setFormData({ ...formData, nature_of_injuries: e.target.value })} rows={2} placeholder="Describe the nature and extent of injuries..." />
                </div>

                {/* Action Taken */}
                <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                  <h4 className="font-medium text-sm">Action Taken</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { key: 'action_first_aid', label: 'First Aid' },
                      { key: 'action_ambulance', label: 'Ambulance Called' },
                      { key: 'action_hospital', label: 'Hospital' },
                      { key: 'action_police', label: 'Police' },
                      { key: 'action_other', label: 'Other' },
                    ].map(({ key, label }) => (
                      <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox checked={(formData as any)[key]} onCheckedChange={(c) => setFormData({ ...formData, [key]: !!c } as any)} />
                        {label}
                      </label>
                    ))}
                  </div>
                  {formData.action_other && (
                    <Input placeholder="Specify other action..." value={formData.action_other_text} onChange={(e) => setFormData({ ...formData, action_other_text: e.target.value })} />
                  )}
                </div>

                {/* Witnesses */}
                <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                  <h4 className="font-medium text-sm">Witness(es)</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <Input placeholder="Witness 1 — Name" value={formData.witness1_name} onChange={(e) => setFormData({ ...formData, witness1_name: e.target.value })} />
                    <Input placeholder="Witness 1 — Contact" value={formData.witness1_contact} onChange={(e) => setFormData({ ...formData, witness1_contact: e.target.value })} />
                    <Input placeholder="Witness 2 — Name" value={formData.witness2_name} onChange={(e) => setFormData({ ...formData, witness2_name: e.target.value })} />
                    <Input placeholder="Witness 2 — Contact" value={formData.witness2_contact} onChange={(e) => setFormData({ ...formData, witness2_contact: e.target.value })} />
                  </div>
                  <Input placeholder="Other witness names (comma separated)" value={formData.witness_names} onChange={(e) => setFormData({ ...formData, witness_names: e.target.value })} />
                </div>

                {/* Prevention & Approval */}
                <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                  <h4 className="font-medium text-sm">Prevention &amp; Approval</h4>
                  <div className="space-y-2">
                    <Label>Actions That Could Have Prevented This</Label>
                    <Textarea value={formData.prevention_actions} onChange={(e) => setFormData({ ...formData, prevention_actions: e.target.value })} rows={2} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Input placeholder="Form Completed By" value={formData.completed_by} onChange={(e) => setFormData({ ...formData, completed_by: e.target.value })} />
                    <Input placeholder="Signature" value={formData.completed_signature} onChange={(e) => setFormData({ ...formData, completed_signature: e.target.value })} />
                    <div className="space-y-1">
                      <Label htmlFor="completed-date" className="text-xs text-muted-foreground">Date Completed</Label>
                      <Input id="completed-date" type="date" value={formData.completed_date} onChange={(e) => setFormData({ ...formData, completed_date: e.target.value })} />
                    </div>
                    <div />
                    <Input placeholder="Approved By" value={formData.approved_by_name} onChange={(e) => setFormData({ ...formData, approved_by_name: e.target.value })} />
                    <Input placeholder="Position" value={formData.approved_by_position} onChange={(e) => setFormData({ ...formData, approved_by_position: e.target.value })} />
                    <div className="space-y-1">
                      <Label htmlFor="approved-date" className="text-xs text-muted-foreground">Date Approved</Label>
                      <Input id="approved-date" type="date" value={formData.approved_date} onChange={(e) => setFormData({ ...formData, approved_date: e.target.value })} />
                    </div>
                  </div>
                </div>

                {/* RIDDOR */}
                <div className="flex items-center space-x-2 p-3 border rounded-lg bg-amber-50 dark:bg-amber-950/20">
                  <Checkbox id="reported_to_riddor" checked={formData.reported_to_riddor} onCheckedChange={(checked) => setFormData({ ...formData, reported_to_riddor: !!checked })} />
                  <Label htmlFor="reported_to_riddor" className="cursor-pointer text-amber-800 dark:text-amber-200">
                    Reportable under RIDDOR (Reporting of Injuries, Diseases and Dangerous Occurrences Regulations)
                  </Label>
                </div>
              </>
            )}

            {/* File Attachments */}
            <FileAttachment
              files={attachedFiles}
              onFilesChange={setAttachedFiles}
              bucket="documents"
              folderPath="incidents"
              maxFiles={10}
              label="Attach Evidence (Photos, Videos, Documents)"
              accept="*/*"
              savedFiles={safetyFiles(editing?.images)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : formData.incident_type === 'accident' ? 'Report Accident' : 'Report Incident'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <DialogTitle>{selectedIncident?.incident_type === 'accident' ? 'Accident' : 'Incident'} Details</DialogTitle>
              <Button variant="outline" size="sm" onClick={() => printIncident(selectedIncident)} className="mr-10">
                <Printer className="h-4 w-4 mr-1" /> Print
              </Button>
            </div>
          </DialogHeader>
          {selectedIncident && (
            <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
              <div>
                <Label className="text-muted-foreground">Title</Label>
                <p className="font-medium">{selectedIncident.title}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Description</Label>
                <p className="whitespace-pre-wrap break-words">{selectedIncident.description || '-'}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Date</Label>
                  <p>{format(new Date(selectedIncident.incident_date), 'PPP')}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  {canChangeStatus ? (
                    <Select value={selectedIncident.status} onValueChange={v => changeStatus(selectedIncident, v)} disabled={savingStatus}>
                      <SelectTrigger className="mt-1" aria-label="Status"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(INCIDENT_STATUSES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div><Badge className={getStatusBadgeColor(selectedIncident.status)}>{safetyLabel(selectedIncident.status, INCIDENT_STATUSES)}</Badge></div>
                  )}
                  {selectedIncident.closed_at && (
                    <p className="text-xs text-muted-foreground mt-1">Closed {format(new Date(selectedIncident.closed_at), 'PPP')}</p>
                  )}
                </div>
              </div>
              <div>
                <Label className="text-muted-foreground">Location</Label>
                <p>{selectedIncident.location_details || '-'}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Branch</Label>
                  <p>{branchName(selectedIncident.branch_id) || '-'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Reported By</Label>
                  <p>{people[selectedIncident.reported_by] || '-'}</p>
                </div>
              </div>
              {(selectedIncident.incident_type === 'accident' || selectedIncident.incident_type === 'near_miss') && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-muted-foreground">{selectedIncident.incident_type === 'accident' ? 'Person Injured' : 'Person Involved'}</Label>
                      <p>{selectedIncident.victim_name || '-'}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Injury Type</Label>
                      <p>{safetyLabel(selectedIncident.injury_type, INJURY_TYPES) || '-'}</p>
                    </div>
                  </div>
                  {extraDetails(selectedIncident).length > 0 && (
                    <div className="border rounded-lg p-4 bg-muted/30">
                      <h4 className="font-medium text-sm mb-3">Additional Details</h4>
                      <dl className="space-y-2 text-sm">
                        {extraDetails(selectedIncident).map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-xs text-muted-foreground">{label}</dt>
                            <dd className="whitespace-pre-wrap break-words">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                </>
              )}

              {/* View Attached Files with Video Support */}
              <FileViewer
                files={safetyFiles(selectedIncident.images)}
                bucket="documents"
                label="Attached Evidence"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
