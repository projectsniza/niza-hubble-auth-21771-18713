import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import EditRecordButton from '@/components/shared/EditRecordButton';
import { updateRecord } from '@/lib/recordChanges';
import { useOrgSetting } from '@/hooks/useOrgSetting';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Search, FileText, Calendar, User, Upload, Paperclip, Building2, MapPin, Eye, Download, X, Trash2, FolderOpen, ChevronRight, ArrowLeft, Store, Settings as SettingsIcon } from 'lucide-react';
import VendorManagementDialog, { Vendor } from '@/components/vendors/VendorManagementDialog';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useOrgBranch } from '@/contexts/OrgBranchContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { OrgBranchFilter } from '@/components/filters/OrgBranchFilter';
import { logActivity } from '@/hooks/useActivityLogs';

/** How many cards the list shows at first; "Show more" adds the same again. */
const LIST_PAGE = 50;

interface DailyReport {
  id: string;
  title: string;
  report_type: string | null;
  report_date?: string | null;
  files: any;
  vendor_ids?: any;
  submitted_by: string;
  submitted_at: string | null;
  created_at: string | null;
  branch_id: string;
  organization_id: string;
  branch?: { name: string } | null;
  organization?: { name: string } | null;
  submitter?: { name: string; display_name: string | null } | null;
}

export default function DailyReports() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [reportType, setReportType] = useState('report');
  const [customTypeName, setCustomTypeName] = useState('');
  const [reportDate, setReportDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const reportMonthYear = reportDate.slice(0, 7);
  const [files, setFiles] = useState<File[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  // The open report is looked up by id, so the dialog always shows the freshest copy.
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(LIST_PAGE);
  const [reportToDelete, setReportToDelete] = useState<DailyReport | null>(null);
  const [fileToDelete, setFileToDelete] = useState<{ reportId: string; file: any } | null>(null);
  const [deletingFile, setDeletingFile] = useState(false);
  
  // Use centralized org/branch data
  const { organizations, branches } = useOrgBranch();
  const [viewMode, setViewMode] = useState<'all' | 'organization' | 'branch'>('all');
  const [selectedOrg, setSelectedOrg] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  
  const canViewFilters = user?.role === 'super_admin' || user?.role === 'hr';
  const reportCategoryOptions = useOrgSetting('report_categories');
  const viewingReport = useMemo(() => reports.find(r => r.id === viewingId) ?? null, [reports, viewingId]);
  const setViewingReport = (r: DailyReport | null) => setViewingId(r?.id ?? null);
  
  // ---- loading ---------------------------------------------------------------------------------
  // The newest reports are fetched and shown straight away; the older history follows in the background in
  // parallel pages. A sequence number makes sure a slow, older answer can never overwrite a newer one.
  const fetchSeq = useRef(0);
  const profileCache = useRef(new Map<string, { id: string; name: string; display_name: string | null }>());
  const REPORT_SELECT = `*, branch:branches(name), organization:organizations(name)`;
  const FIRST_PAGE = 200;
  const PAGE = 500;

  const scopeQuery = useCallback((query: any) => {
    if (!user) return query;
    if (user.role === 'manager') return query.eq('submitted_by', user.id);
    if (user.role === 'hr') {
      if (user.organizationId && user.branchId) return query.eq('branch_id', user.branchId);
      if (user.organizationId) return query.eq('organization_id', user.organizationId);
    }
    return query;
  }, [user?.id, user?.role, user?.organizationId, user?.branchId]);

  const attachSubmitters = useCallback(async (rows: any[]): Promise<DailyReport[]> => {
    const missing = [...new Set(rows.map(r => r.submitted_by))].filter(id => id && !profileCache.current.has(id));
    for (let i = 0; i < missing.length; i += 100) {
      const { data } = await supabase.from('profiles').select('id, name, display_name').in('id', missing.slice(i, i + 100));
      (data || []).forEach((p: any) => profileCache.current.set(p.id, p));
    }
    return rows.map(r => ({ ...r, submitter: profileCache.current.get(r.submitted_by) || null }));
  }, []);

  const fetchReports = useCallback(async () => {
    if (!user) return;
    const seq = ++fetchSeq.current;
    try {
      const first = await scopeQuery(
        supabase.from('daily_reports').select(REPORT_SELECT)
          .order('submitted_at', { ascending: false }).order('id').range(0, FIRST_PAGE - 1)
      );
      if (first.error) throw first.error;
      const firstRows = await attachSubmitters(first.data || []);
      if (seq !== fetchSeq.current) return;
      setReports(firstRows);
      setLoading(false);
      if ((first.data || []).length < FIRST_PAGE) return;

      // the rest of the history, a few pages at a time
      const { count } = await scopeQuery(supabase.from('daily_reports').select('id', { count: 'exact', head: true }));
      const total = Math.min(count ?? 0, 20000);
      const starts: number[] = [];
      for (let from = FIRST_PAGE; from < total; from += PAGE) starts.push(from);
      let merged = firstRows;
      for (let i = 0; i < starts.length; i += 4) {
        const results = await Promise.all(starts.slice(i, i + 4).map(from =>
          scopeQuery(
            supabase.from('daily_reports').select(REPORT_SELECT)
              .order('submitted_at', { ascending: false }).order('id').range(from, from + PAGE - 1)
          )
        ));
        const rows: any[] = [];
        for (const r of results) {
          if (r.error) throw r.error;
          rows.push(...(r.data || []));
        }
        const withSubmitters = await attachSubmitters(rows);
        if (seq !== fetchSeq.current) return;
        const have = new Set(merged.map(m => m.id));
        merged = [...merged, ...withSubmitters.filter(w => !have.has(w.id))];
        setReports(merged);
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
      if (seq === fetchSeq.current) setLoading(false);
    }
  }, [user?.id, scopeQuery, attachSubmitters]);

  // Bring ONE report up to date (after a change somewhere else) without reloading the whole list.
  const refreshOne = useCallback(async (id: string) => {
    if (!user) return;
    const { data } = await scopeQuery(supabase.from('daily_reports').select(REPORT_SELECT).eq('id', id)).maybeSingle();
    if (!data) {
      setReports(prev => prev.filter(r => r.id !== id));
      return;
    }
    const [row] = await attachSubmitters([data]);
    setReports(prev => {
      const without = prev.filter(r => r.id !== id);
      return [row, ...without].sort((a, b) => (b.submitted_at || '').localeCompare(a.submitted_at || ''));
    });
  }, [user?.id, scopeQuery, attachSubmitters]);

  useEffect(() => {
    fetchReports();

    // Live updates: apply just the row that changed
    const channel = supabase
      .channel('daily-reports-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_reports' },
        (payload: any) => {
          if (payload.eventType === 'DELETE') {
            setReports(prev => prev.filter(r => r.id !== payload.old?.id));
            setViewingId(prev => (prev === payload.old?.id ? null : prev));
          } else if (payload.new?.id) {
            refreshOne(payload.new.id);
          }
        }
      )
      .subscribe();

    return () => {
      fetchSeq.current++;
      supabase.removeChannel(channel);
    };
  }, [fetchReports, refreshOne]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = Array.from(e.target.files || []);
    setFiles(prev => [...prev, ...uploadedFiles]);
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  // For HR users without a branch, allow selecting one
  const [selectedSubmitOrg, setSelectedSubmitOrg] = useState('');
  const [selectedSubmitBranch, setSelectedSubmitBranch] = useState('');

  const needsBranchSelection = (user?.role === 'super_admin' || user?.role === 'hr') && !user?.branchId;
  const submitOrgId = user?.organizationId || selectedSubmitOrg;
  const submitBranchId = user?.branchId || selectedSubmitBranch;

  // Vendor selection (only for invoice type)
  const [vendorList, setVendorList] = useState<Vendor[]>([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [showVendorManager, setShowVendorManager] = useState(false);
  const [vendorMap, setVendorMap] = useState<Record<string, string>>({});

  const fetchVendorsForBranch = useCallback(async (branchId: string | undefined) => {
    if (!branchId) { setVendorList([]); return; }
    const { data } = await supabase
      .from('vendors')
      .select('*')
      .eq('branch_id', branchId)
      .eq('is_active', true)
      .order('name');
    setVendorList((data as any) || []);
  }, []);

  useEffect(() => {
    if (showUploadDialog && reportType === 'invoice' && submitBranchId) {
      fetchVendorsForBranch(submitBranchId);
    }
  }, [showUploadDialog, reportType, submitBranchId, fetchVendorsForBranch]);

  // Build a global vendor map for displaying tags on report cards.
  // Use union of branches across all loaded reports + ids referenced directly,
  // so tags resolve even when scope filters change.
  const vendorKey = useMemo(() => {
    const branchIds = Array.from(new Set(reports.map(r => r.branch_id).filter(Boolean))).sort();
    const vendorIds = Array.from(new Set(
      reports.flatMap(r => Array.isArray(r.vendor_ids) ? r.vendor_ids : []).filter(Boolean)
    )).sort();
    return JSON.stringify([branchIds, vendorIds]);
  }, [reports]);

  useEffect(() => {
    const [branchIds, vendorIds] = JSON.parse(vendorKey) as [string[], string[]];
    if (branchIds.length === 0 && vendorIds.length === 0) { setVendorMap({}); return; }
    const run = async () => {
      const map: Record<string, string> = {};
      if (branchIds.length > 0) {
        const { data } = await supabase
          .from('vendors')
          .select('id,name')
          .in('branch_id', branchIds);
        (data || []).forEach((v: any) => { map[v.id] = v.name; });
      }
      // Resolve any referenced vendor ids that weren't in branch lookup
      const missing = vendorIds.filter(id => !map[id]);
      if (missing.length > 0) {
        const { data } = await supabase
          .from('vendors')
          .select('id,name')
          .in('id', missing);
        (data || []).forEach((v: any) => { map[v.id] = v.name; });
      }
      setVendorMap(map);
    };
    run();
  }, [vendorKey]);

  const toggleVendor = (id: string) => {
    setSelectedVendorIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleSubmitReport = async () => {
    if (!reportTitle || files.length === 0) {
      toast({
        title: "Missing Information",
        description: "Please provide a title and attach at least one file",
        variant: "destructive",
      });
      return;
    }

    // Validate custom type name when "other" is selected
    if (reportType === 'other' && !customTypeName.trim()) {
      toast({
        title: "Missing Information",
        description: "Please provide a custom type name",
        variant: "destructive",
      });
      return;
    }

    if (!submitOrgId || !submitBranchId) {
      toast({
        title: "Error",
        description: "Please select an organization and branch",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      // Upload files to storage
      const uploadedFiles: any[] = [];
      for (const file of files) {
        // Sanitize file name — Supabase storage keys must avoid special chars,
        // emojis, slashes, repeated dots etc. Some store till exports include
        // names like "01/05" or contain spaces/quotes that break uploads.
        const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')) : '';
        const base = file.name.slice(0, file.name.length - ext.length)
          .replace(/[^a-zA-Z0-9._-]+/g, '_')
          .replace(/_+/g, '_')
          .replace(/^[._-]+|[._-]+$/g, '')
          .slice(0, 80) || 'file';
        const safeExt = ext.replace(/[^a-zA-Z0-9.]+/g, '').slice(0, 12);
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${base}${safeExt}`;
        const filePath = `daily-reports/${user.id}/${fileName}`;
        
        const { error: uploadError } = await supabase.storage
          .from('documents')
          .upload(filePath, file, { contentType: file.type || 'application/octet-stream', upsert: false });

        if (uploadError) throw uploadError;

        uploadedFiles.push({
          name: file.name,
          path: filePath,
          size: file.size,
          type: file.type
        });
      }

      // Insert report record
      const finalReportType = reportType === 'other' && customTypeName ? customTypeName : reportType;
      const { data: inserted, error } = await supabase.from('daily_reports').insert({
        title: reportTitle,
        report_type: finalReportType,
        report_month: reportMonthYear,
        report_date: reportDate,
        files: uploadedFiles,
        vendor_ids: finalReportType === 'invoice' ? selectedVendorIds : [],
        submitted_by: user.id,
        submitted_at: new Date().toISOString(),
        organization_id: submitOrgId,
        branch_id: submitBranchId
      } as any).select('id').single();

      if (error) throw error;
      if (inserted?.id) refreshOne(inserted.id);

      // Log activity for super admin notification
      await logActivity({
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        activityType: 'report_submission',
        activityCategory: 'reports',
        title: 'New Daily Report',
        description: `${user.name} submitted "${reportTitle}" report`,
        organizationId: submitOrgId,
        branchId: submitBranchId,
      });

      toast({
        title: "Report Submitted",
        description: `Your ${reportType} has been sent to the admin`,
      });

      setReportTitle('');
      setReportType('report');
      setCustomTypeName('');
      setReportDate(format(new Date(), 'yyyy-MM-dd'));
      setFiles([]);
      setSelectedVendorIds([]);
      setShowUploadDialog(false);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to submit report';
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadFile = async (filePath: string, fileName: string) => {
    try {
      const { data, error } = await supabase.storage
        .from('documents')
        .download(filePath);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: "Failed to download file",
        variant: "destructive",
      });
    }
  };

  // Open one attached file in a new tab (PDFs and images show straight in the browser).
  const handleViewFile = async (filePath: string) => {
    const win = window.open('', '_blank');
    try {
      const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 300);
      if (error || !data?.signedUrl) throw error || new Error('No link');
      if (win) win.location.href = data.signedUrl;
      else window.open(data.signedUrl, '_blank');
    } catch {
      win?.close();
      toast({ title: 'Error', description: 'Failed to open file', variant: 'destructive' });
    }
  };

  // Only a Super Admin, or the person who submitted the report, may remove a file from it
  // (that is what the database allows).
  const canDeleteFile = useCallback((report: DailyReport) => {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return (user.role === 'manager' || user.role === 'hr') && report.submitted_by === user.id;
  }, [user]);

  // Remove ONE attached file: the report keeps its other files.
  const handleDeleteFile = async () => {
    if (!fileToDelete) return;
    const { reportId, file } = fileToDelete;
    const report = reports.find(r => r.id === reportId);
    if (!report) { setFileToDelete(null); return; }
    setDeletingFile(true);
    try {
      const remaining = (Array.isArray(report.files) ? report.files : []).filter((f: any) => f.path !== file.path);
      const { data, error } = await supabase
        .from('daily_reports')
        .update({ files: remaining } as any)
        .eq('id', reportId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('You can only delete files from reports you submitted.');

      // the report no longer points at the file, so clean up the stored copy too
      try { await supabase.storage.from('documents').remove([file.path]); } catch { /* the record is already updated */ }

      setReports(prev => prev.map(r => (r.id === reportId ? { ...r, files: remaining } : r)));
      toast({ title: 'File deleted', description: `"${file.name}" was removed from this report.` });
    } catch (error: unknown) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to delete file',
        variant: 'destructive',
      });
    } finally {
      setDeletingFile(false);
      setFileToDelete(null);
    }
  };

  const canDeleteReport = useCallback((report: DailyReport) => {
    if (!user) return false;
    // Same as the database rule: Super Admin deletes any report; HR and store logins only their own.
    if (user.role === 'super_admin') return true;
    if ((user.role === 'hr' || user.role === 'manager') && report.submitted_by === user.id) return true;
    return false;
  }, [user]);

  const renderEditReport = (report: DailyReport) => {
    const reportDay = report.report_date || (report.submitted_at ? format(new Date(report.submitted_at), 'yyyy-MM-dd') : '');
    return (
      <EditRecordButton
        size="sm"
        label="Edit report"
        title="Edit Report"
        description="The attached files stay as they are."
        fields={[
          { key: 'title', label: 'Title', required: true },
          { key: 'type', label: 'Type', type: 'select', options: reportCategoryOptions.filter(o => o.value !== 'other') },
          { key: 'date', label: 'Report Date', type: 'date', required: true },
        ]}
        initial={{ title: report.title, type: report.report_type || 'report', date: reportDay }}
        successMessage="Report updated"
        onSave={async v => {
          await updateRecord('daily_reports', report.id, {
            title: String(v.title).trim(),
            report_type: v.type,
            report_date: v.date,
            report_month: String(v.date).slice(0, 7),
            ...(v.type === 'invoice' ? {} : { vendor_ids: [] }),
          });
          await refreshOne(report.id);
        }}
      />
    );
  };

  const handleDeleteReport = async (report: DailyReport) => {
    try {
      const { data: removed, error } = await supabase.from('daily_reports').delete().eq('id', report.id).select('id');
      if (error) throw error;
      if (!removed || removed.length === 0) throw new Error('This report was not deleted: you can only delete reports you submitted.');

      toast({
        title: 'Deleted',
        description: 'Daily report deleted successfully.',
      });

      setReports(prev => prev.filter(r => r.id !== report.id));
      setViewingId((prev) => (prev === report.id ? null : prev));
      setReportToDelete(null);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete report';
      toast({
        title: 'Error',
        description: message,
        variant: 'destructive',
      });
    }
  };

  // Memoized filtering for better performance
  const filteredReports = useMemo(() => reports.filter(report => {
    const matchesSearch = report.title.toLowerCase().includes(searchQuery.toLowerCase());

    // Use report_date (the day work happened); fallback to report_month or submitted_at
    const reportDateStr = (report as any).report_date
      || ((report as any).report_month ? `${(report as any).report_month}-01` : null)
      || (report.submitted_at ? format(new Date(report.submitted_at), 'yyyy-MM-dd') : null);
    const reportMonth = reportDateStr ? reportDateStr.slice(0, 7) : null;

    const matchesMonth = !monthFilter || reportMonth === monthFilter;
    const matchesDate = !dateFilter || reportDateStr === dateFilter;

    // Apply org/branch filters for super admin / full HR
    if (canViewFilters && viewMode !== 'all') {
      if (viewMode === 'organization' && selectedOrg) {
        return matchesSearch && matchesMonth && matchesDate && report.organization_id === selectedOrg;
      }
      if (viewMode === 'branch' && selectedBranch) {
        return matchesSearch && matchesMonth && matchesDate && report.branch_id === selectedBranch;
      }
      if (viewMode === 'organization' && !selectedOrg) {
        return matchesSearch && matchesMonth && matchesDate;
      }
      if (viewMode === 'branch' && selectedOrg && !selectedBranch) {
        return matchesSearch && matchesMonth && matchesDate && report.organization_id === selectedOrg;
      }
    }

    return matchesSearch && matchesMonth && matchesDate;
  }), [reports, searchQuery, dateFilter, monthFilter, canViewFilters, viewMode, selectedOrg, selectedBranch]);

  useEffect(() => { setVisibleCount(LIST_PAGE); }, [searchQuery, dateFilter, monthFilter, viewMode, selectedOrg, selectedBranch]);

  const canCreateReport = user?.role === 'super_admin' || user?.role === 'manager' || user?.role === 'hr';

  // Folder view state
  const [folderBranch, setFolderBranch] = useState<string | null>(null);
  const [folderType, setFolderType] = useState<string | null>(null);
  const [folderVendor, setFolderVendor] = useState<string | null>(null); // vendor id, '__untagged__', or null
  const [folderMonth, setFolderMonth] = useState<string | null>(null);
  const [folderDateFilter, setFolderDateFilter] = useState<string>('');

  // Vendors for the currently-open invoice folder (branch-scoped)
  const [folderBranchVendors, setFolderBranchVendors] = useState<Vendor[]>([]);
  useEffect(() => {
    const loadVendors = async () => {
      if (!folderBranch || folderType !== 'invoice') { setFolderBranchVendors([]); return; }
      const { data } = await supabase
        .from('vendors')
        .select('*')
        .eq('branch_id', folderBranch)
        .order('name');
      setFolderBranchVendors((data as any) || []);
    };
    loadVendors();
  }, [folderBranch, folderType]);

  // Filter invoice reports by vendor selection
  const filterByVendor = (rs: DailyReport[]) => {
    if (folderType !== 'invoice' || !folderVendor) return rs;
    return rs.filter(r => {
      const ids: string[] = Array.isArray(r.vendor_ids) ? r.vendor_ids : [];
      if (folderVendor === '__untagged__') return ids.length === 0;
      return ids.includes(folderVendor);
    });
  };

  const REPORT_CATEGORIES = reportCategoryOptions.map(o => o.value);
  const categoryLabel = (cat: string) => {
    const label = reportCategoryOptions.find(o => o.value === cat)?.label || cat.charAt(0).toUpperCase() + cat.slice(1);
    return label + 's';
  };

  // Group reports by branch
  const reportsByBranch = useMemo(() => {
    const map: Record<string, { name: string; reports: DailyReport[] }> = {};
    reports.forEach(r => {
      if (!map[r.branch_id]) {
        map[r.branch_id] = { name: r.branch?.name || 'Unknown Branch', reports: [] };
      }
      map[r.branch_id].reports.push(r);
    });
    return map;
  }, [reports]);

  // Get unique months for a branch/type — based on report_date
  const getMonthsForType = (branchId: string, type: string) => {
    const branchReports = reportsByBranch[branchId]?.reports || [];
    const typeReports = branchReports.filter(r => {
      const rt = (r.report_type || 'report').toLowerCase();
      if (type === 'other') return !['report', 'invoice', 'receipt', 'letter'].includes(rt);
      return rt === type;
    });
    const months = new Set<string>();
    typeReports.forEach(r => {
      const rd = (r as any).report_date as string | null;
      const rm = rd ? rd.slice(0, 7)
        : ((r as any).report_month || (r.submitted_at ? format(new Date(r.submitted_at), 'yyyy-MM') : null));
      if (rm) months.add(rm);
    });
    return [...months].sort().reverse();
  };

  // Get reports for a specific branch/type/month — match on report_date
  const getReportsForFolder = (branchId: string, type: string, month: string) => {
    const branchReports = reportsByBranch[branchId]?.reports || [];
    return branchReports.filter(r => {
      const rt = (r.report_type || 'report').toLowerCase();
      const isTypeMatch = type === 'other' ? !['report', 'invoice', 'receipt', 'letter'].includes(rt) : rt === type;
      const rd = (r as any).report_date as string | null;
      const rm = rd ? rd.slice(0, 7)
        : ((r as any).report_month || (r.submitted_at ? format(new Date(r.submitted_at), 'yyyy-MM') : null));
      return isTypeMatch && rm === month;
    });
  };

  const formatMonthLabel = (m: string) => {
    const [year, month] = m.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return format(date, 'MMMM yyyy');
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-foreground">Daily Reports</h2>
          <p className="text-muted-foreground mt-1">
            {canCreateReport 
              ? 'Upload and submit reports and invoices to admin' 
              : 'View all submitted reports and invoices'}
          </p>
        </div>
        
        {canCreateReport && (
          <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Upload className="h-4 w-4" />
                Upload Report/Invoice
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Upload Report or Invoice</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {needsBranchSelection && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Organization *</Label>
                      <Select value={selectedSubmitOrg} onValueChange={(v) => { setSelectedSubmitOrg(v); setSelectedSubmitBranch(''); }}>
                        <SelectTrigger><SelectValue placeholder="Select organization" /></SelectTrigger>
                        <SelectContent>
                          {organizations.map(org => (
                            <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Branch *</Label>
                      <Select value={selectedSubmitBranch} onValueChange={setSelectedSubmitBranch}>
                        <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                        <SelectContent>
                          {branches.filter(b => selectedSubmitOrg ? b.organization_id === selectedSubmitOrg : (user?.organizationId ? b.organization_id === user.organizationId : true)).map(b => (
                            <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="reportTitle">Title *</Label>
                  <Input 
                    id="reportTitle" 
                    placeholder="Enter custom report name..." 
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type">Type</Label>
                  <Select value={reportType} onValueChange={(v) => { setReportType(v); if (v !== 'other') setCustomTypeName(''); }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="report">Report</SelectItem>
                      <SelectItem value="invoice">Invoice</SelectItem>
                      <SelectItem value="receipt">Receipt</SelectItem>
                      <SelectItem value="letter">Letters</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {reportType === 'other' && (
                  <div className="space-y-2">
                    <Label htmlFor="customType">Custom Type Name *</Label>
                    <Input 
                      id="customType" 
                      placeholder="Enter custom type name..." 
                      value={customTypeName}
                      onChange={(e) => setCustomTypeName(e.target.value)}
                    />
                  </div>
                )}
                {reportType === 'invoice' && (
                  <div className="space-y-2 rounded-lg border p-3 bg-muted/30">
                    <div className="flex items-center justify-between">
                      <Label className="flex items-center gap-2">
                        <Store className="h-4 w-4" /> Tag Vendors (optional)
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!submitBranchId}
                        onClick={() => setShowVendorManager(true)}
                      >
                        <SettingsIcon className="h-3.5 w-3.5 mr-1" />
                        Manage Vendors
                      </Button>
                    </div>
                    {!submitBranchId ? (
                      <p className="text-xs text-muted-foreground">Select a branch first to load vendors.</p>
                    ) : vendorList.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No vendors yet for this branch. Click "Manage Vendors" to add one.
                      </p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-2">
                          {vendorList.map((v) => {
                            const checked = selectedVendorIds.includes(v.id);
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => toggleVendor(v.id)}
                                className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                                  checked
                                    ? 'bg-primary text-primary-foreground border-primary'
                                    : 'bg-background hover:bg-muted border-border'
                                }`}
                              >
                                {v.name}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {selectedVendorIds.length} vendor(s) selected. Tap to toggle.
                        </p>
                      </>
                    )}
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Report Date *</Label>
                  <Input 
                    type="date" 
                    value={reportDate} 
                    onChange={(e) => setReportDate(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Pick the date the work happened. The report will be filed under{' '}
                    <span className="font-medium">{format(new Date(reportDate), 'MMMM yyyy')}</span> in the folder view.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="files">Attach Files * (Multiple allowed)</Label>
                  <div className="flex items-center gap-4">
                    <label htmlFor="files" className="cursor-pointer">
                      <div className="flex items-center gap-2 px-4 py-2 border border-border rounded-md hover:bg-muted transition-colors">
                        <Paperclip className="h-4 w-4" />
                        <span className="text-sm">Choose Files</span>
                      </div>
                      <input
                        id="files"
                        type="file"
                        multiple
                        accept="*/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    {files.length > 0 && (
                      <span className="text-sm text-muted-foreground">
                        {files.length} file(s) selected
                      </span>
                    )}
                  </div>
                  {files.length > 0 && (
                    <div className="space-y-1 mt-2">
                      {files.map((file, idx) => (
                        <div key={idx} className="text-sm text-muted-foreground flex items-center gap-2 justify-between bg-muted p-2 rounded">
                          <div className="flex items-center gap-2">
                            <FileText className="h-3 w-3" />
                            {file.name}
                          </div>
                          <Button variant="ghost" size="sm" onClick={() => removeFile(idx)}>
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <Button onClick={handleSubmitReport} className="w-full" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit to Admin'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Tabs defaultValue="list" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="list">List View</TabsTrigger>
          <TabsTrigger value="folders">
            <FolderOpen className="h-4 w-4 mr-1" />
            Folder View
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
      {canViewFilters && (
        <OrgBranchFilter
          organizations={organizations}
          branches={branches}
          viewMode={viewMode}
          selectedOrg={selectedOrg}
          selectedBranch={selectedBranch}
          onViewModeChange={setViewMode}
          onOrgChange={setSelectedOrg}
          onBranchChange={setSelectedBranch}
        />
      )}

      <div className="flex flex-wrap gap-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search reports..." 
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-sm text-muted-foreground whitespace-nowrap">Report month:</Label>
          <Input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-auto"
          />
          {monthFilter && (
            <Button variant="ghost" size="sm" onClick={() => setMonthFilter('')}>
              Clear
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-sm text-muted-foreground whitespace-nowrap">Report date:</Label>
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-auto"
          />
          {dateFilter && (
            <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <NizaLoaderInline />
        </div>
      ) : filteredReports.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <FileText className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-foreground mb-2">No reports found</h3>
              <p className="text-muted-foreground mb-4">
                {canCreateReport ? 'Upload your first report or invoice' : 'No reports have been submitted yet'}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredReports.slice(0, visibleCount).map((report) => (
            <Card key={report.id} className="p-6 hover:shadow-lg transition-shadow">
              <div className="flex justify-between items-start">
                <div className="flex gap-4 flex-1">
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                    <FileText className="h-6 w-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <h3 className="font-semibold text-foreground">{report.title}</h3>
                      <Badge variant="secondary" className="capitalize">
                        {report.report_type || 'report'}
                      </Badge>
                      {Array.isArray(report.vendor_ids) && report.vendor_ids.length > 0 && (
                        report.vendor_ids.slice(0, 4).map((vid: string) => (
                          <Badge key={vid} className="gap-1 text-xs bg-purple-100 text-purple-800 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-300 dark:border-purple-700">
                            <Store className="h-3 w-3" />
                            {vendorMap[vid] || 'Vendor'}
                          </Badge>
                        ))
                      )}
                      {Array.isArray(report.vendor_ids) && report.vendor_ids.length > 4 && (
                        <Badge className="text-xs bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-300 dark:border-purple-700">+{report.vendor_ids.length - 4} more</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {report.submitted_at ? format(new Date(report.submitted_at), 'dd/MM/yyyy HH:mm') : 'N/A'}
                      </div>
                      <div className="flex items-center gap-1">
                        <User className="h-4 w-4" />
                        {report.submitter?.display_name || report.submitter?.name || 'Unknown'}
                      </div>
                      {report.organization?.name && (
                        <div className="flex items-center gap-1">
                          <Building2 className="h-4 w-4" />
                          {report.organization.name}
                        </div>
                      )}
                      {report.branch?.name && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <MapPin className="h-4 w-4" />
                          <span>{report.branch.name}</span>
                          {Array.isArray(report.vendor_ids) && report.vendor_ids.length > 0 && (
                            <>
                              {report.vendor_ids.slice(0, 3).map((vid: string) => (
                                <Badge key={vid} className="gap-1 text-[10px] py-0 px-1.5 bg-purple-100 text-purple-800 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-300 dark:border-purple-700">
                                  <Store className="h-2.5 w-2.5" />
                                  {vendorMap[vid] || 'Vendor'}
                                </Badge>
                              ))}
                              {report.vendor_ids.length > 3 && (
                                <Badge className="text-[10px] py-0 px-1.5 bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-300 dark:border-purple-700">+{report.vendor_ids.length - 3}</Badge>
                              )}
                            </>
                          )}
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <Paperclip className="h-4 w-4" />
                        {Array.isArray(report.files) ? report.files.length : 0} file(s)
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canDeleteReport(report) && renderEditReport(report)}
                  {canDeleteReport(report) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setReportToDelete(report)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => setViewingReport(report)}>
                    <Eye className="h-4 w-4 mr-1" />
                    View Details
                  </Button>
                </div>
              </div>
            </Card>
          ))}
          {filteredReports.length > visibleCount && (
            <div className="flex flex-col items-center gap-2 py-2">
              <p className="text-xs text-muted-foreground">Showing {visibleCount} of {filteredReports.length} reports</p>
              <Button variant="outline" onClick={() => setVisibleCount(c => c + LIST_PAGE)}>Show more</Button>
            </div>
          )}
        </div>
      )}

        </TabsContent>

        <TabsContent value="folders" className="space-y-4">
          <div className="flex items-center gap-2 text-sm flex-wrap">
            <Button variant="ghost" size="sm" className={!folderBranch ? 'font-bold' : ''} onClick={() => { setFolderBranch(null); setFolderType(null); setFolderVendor(null); setFolderMonth(null); }}>All Stores</Button>
            {folderBranch && (<><ChevronRight className="h-4 w-4 text-muted-foreground" /><Button variant="ghost" size="sm" className={!folderType ? 'font-bold' : ''} onClick={() => { setFolderType(null); setFolderVendor(null); setFolderMonth(null); }}>{reportsByBranch[folderBranch]?.name || 'Branch'}</Button></>)}
            {folderType && (<><ChevronRight className="h-4 w-4 text-muted-foreground" /><Button variant="ghost" size="sm" className={!folderVendor && !folderMonth ? 'font-bold' : ''} onClick={() => { setFolderVendor(null); setFolderMonth(null); }}>{categoryLabel(folderType)}</Button></>)}
            {folderType === 'invoice' && folderVendor && (<><ChevronRight className="h-4 w-4 text-muted-foreground" /><Button variant="ghost" size="sm" className={!folderMonth ? 'font-bold' : ''} onClick={() => setFolderMonth(null)}>{folderVendor === '__untagged__' ? 'Untagged' : (folderBranchVendors.find(v => v.id === folderVendor)?.name || 'Vendor')}</Button></>)}
            {folderMonth && (<><ChevronRight className="h-4 w-4 text-muted-foreground" /><span className="font-medium">{formatMonthLabel(folderMonth)}</span></>)}
          </div>

          {!folderBranch && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {Object.entries(reportsByBranch).map(([branchId, data]) => (
                <Card key={branchId} className="p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setFolderBranch(branchId); setFolderType(null); setFolderVendor(null); setFolderMonth(null); }}>
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-primary/10"><FolderOpen className="h-6 w-6 text-primary" /></div>
                    <div><p className="font-semibold">{data.name}</p><p className="text-xs text-muted-foreground">{data.reports.length} report(s)</p></div>
                  </div>
                </Card>
              ))}
              {Object.keys(reportsByBranch).length === 0 && <p className="text-muted-foreground col-span-3 text-center py-8">No reports found</p>}
            </div>
          )}

          {folderBranch && !folderType && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {REPORT_CATEGORIES.map(cat => {
                const count = (reportsByBranch[folderBranch]?.reports || []).filter(r => { const rt = (r.report_type || 'report').toLowerCase(); return cat === 'other' ? !['report','invoice','receipt','letter'].includes(rt) : rt === cat; }).length;
                return (
                  <Card key={cat} className="p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setFolderType(cat); setFolderVendor(null); setFolderMonth(null); }}>
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-accent/10"><FolderOpen className="h-6 w-6 text-accent-foreground" /></div>
                      <div><p className="font-semibold">{categoryLabel(cat)}</p><p className="text-xs text-muted-foreground">{count} file(s)</p></div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Vendor folders for Invoices */}
          {folderBranch && folderType === 'invoice' && !folderVendor && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {(() => {
                const invoices = (reportsByBranch[folderBranch]?.reports || []).filter(r => (r.report_type || '').toLowerCase() === 'invoice');
                const untaggedCount = invoices.filter(r => !Array.isArray(r.vendor_ids) || r.vendor_ids.length === 0).length;
                return (
                  <>
                    {folderBranchVendors.map(v => {
                      const cnt = invoices.filter(r => Array.isArray(r.vendor_ids) && r.vendor_ids.includes(v.id)).length;
                      return (
                        <Card key={v.id} className="p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setFolderVendor(v.id); setFolderMonth(null); }}>
                          <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-950/40"><Store className="h-6 w-6 text-purple-700 dark:text-purple-300" /></div>
                            <div><p className="font-semibold">{v.name}</p><p className="text-xs text-muted-foreground">{cnt} file(s)</p></div>
                          </div>
                        </Card>
                      );
                    })}
                    <Card className="p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setFolderVendor('__untagged__'); setFolderMonth(null); }}>
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-muted"><FolderOpen className="h-6 w-6 text-muted-foreground" /></div>
                        <div><p className="font-semibold">Untagged</p><p className="text-xs text-muted-foreground">{untaggedCount} file(s)</p></div>
                      </div>
                    </Card>
                    {folderBranchVendors.length === 0 && (
                      <p className="text-muted-foreground col-span-3 text-center py-4 text-xs">No vendors configured for this branch yet. Add vendors via the upload dialog → "Manage Vendors".</p>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {folderBranch && folderType && (folderType !== 'invoice' || folderVendor) && !folderMonth && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {(() => {
                const months = getMonthsForType(folderBranch, folderType).filter(m => filterByVendor(getReportsForFolder(folderBranch, folderType, m)).length > 0);
                return (
                  <>
                    {months.map(month => (
                      <Card key={month} className="p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFolderMonth(month)}>
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-muted"><Calendar className="h-6 w-6 text-muted-foreground" /></div>
                          <div><p className="font-semibold">{formatMonthLabel(month)}</p><p className="text-xs text-muted-foreground">{filterByVendor(getReportsForFolder(folderBranch, folderType, month)).length} file(s)</p></div>
                        </div>
                      </Card>
                    ))}
                    {months.length === 0 && <p className="text-muted-foreground col-span-3 text-center py-8">No reports in this category</p>}
                  </>
                );
              })()}
            </div>
          )}

          {folderBranch && folderType && folderMonth && (
            <div className="space-y-4">
              {(() => {
                const monthReports = filterByVendor(getReportsForFolder(folderBranch, folderType, folderMonth));
                const getRD = (r: any) => (r.report_date as string | null)
                  || (r.submitted_at ? format(new Date(r.submitted_at), 'yyyy-MM-dd') : null);

                const availableDates = Array.from(new Set(
                  monthReports.map(r => getRD(r)).filter((d): d is string => Boolean(d))
                )).sort().reverse();

                const filtered = folderDateFilter
                  ? monthReports.filter(r => getRD(r) === folderDateFilter)
                  : monthReports;

                const [year, month] = folderMonth.split('-').map(Number);
                const monthStart = `${folderMonth}-01`;
                const monthEnd = format(new Date(year, month, 0), 'yyyy-MM-dd');

                return (
                  <>
                    <Card className="p-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <Label className="text-sm text-muted-foreground whitespace-nowrap">Filter by report date:</Label>
                        <Input
                          type="date"
                          value={folderDateFilter}
                          min={monthStart}
                          max={monthEnd}
                          onChange={(e) => setFolderDateFilter(e.target.value)}
                          className="w-auto"
                        />
                        {availableDates.length > 0 && (
                          <Select value={folderDateFilter || 'all'} onValueChange={(v) => setFolderDateFilter(v === 'all' ? '' : v)}>
                            <SelectTrigger className="w-[180px]">
                              <SelectValue placeholder="All dates" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All dates ({monthReports.length})</SelectItem>
                              {availableDates.map(d => {
                                const cnt = monthReports.filter(r => getRD(r) === d).length;
                                return <SelectItem key={d} value={d}>{format(new Date(d), 'dd MMM yyyy')} ({cnt})</SelectItem>;
                              })}
                            </SelectContent>
                          </Select>
                        )}
                        {folderDateFilter && (
                          <Button variant="ghost" size="sm" onClick={() => setFolderDateFilter('')}>
                            Clear
                          </Button>
                        )}
                        <span className="text-xs text-muted-foreground ml-auto">
                          Showing {filtered.length} of {monthReports.length}
                        </span>
                      </div>
                    </Card>

                    <div className="grid gap-4">
                      {filtered.map(report => (
                        <Card key={report.id} className="p-4 hover:shadow-md transition-shadow">
                          <div className="flex justify-between items-start">
                            <div className="flex gap-3 flex-1">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><FileText className="h-5 w-5 text-primary" /></div>
                              <div><h3 className="font-semibold">{report.title}</h3><p className="text-xs text-muted-foreground mt-1">{report.submitted_at ? format(new Date(report.submitted_at), 'dd/MM/yyyy HH:mm') : 'N/A'} · {Array.isArray(report.files) ? report.files.length : 0} file(s)</p></div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => setViewingReport(report)}><Eye className="h-4 w-4 mr-1" /> View</Button>
                          </div>
                        </Card>
                      ))}
                      {filtered.length === 0 && <p className="text-muted-foreground text-center py-8">No reports for this period</p>}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!reportToDelete} onOpenChange={(open) => !open && setReportToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete report?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the report record. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => reportToDelete && handleDeleteReport(reportToDelete)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!fileToDelete} onOpenChange={(open) => !open && !deletingFile && setFileToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this file?</AlertDialogTitle>
            <AlertDialogDescription>
              "{fileToDelete?.file?.name}" will be removed from this report and deleted. The report's other files stay.
              {(() => {
                const r = reports.find(x => x.id === fileToDelete?.reportId);
                return Array.isArray(r?.files) && r!.files.length <= 1 ? ' This is the only file, so the report will have no files left.' : '';
              })()}
              {' '}This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingFile}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deletingFile}
              onClick={(e) => { e.preventDefault(); handleDeleteFile(); }}
            >
              {deletingFile ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View Report Dialog */}
      <Dialog open={!!viewingReport} onOpenChange={() => setViewingReport(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{viewingReport?.title}</DialogTitle>
          </DialogHeader>
          {viewingReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <Label className="text-muted-foreground">Type</Label>
                  <p className="capitalize">{viewingReport.report_type || 'Report'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Submitted By</Label>
                  <p>{viewingReport.submitter?.display_name || viewingReport.submitter?.name || 'Unknown'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Organization</Label>
                  <p>{viewingReport.organization?.name || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Branch</Label>
                  <p>{viewingReport.branch?.name || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Submitted At</Label>
                  <p>{viewingReport.submitted_at ? format(new Date(viewingReport.submitted_at), 'dd/MM/yyyy HH:mm') : 'N/A'}</p>
                </div>
              </div>

              {Array.isArray(viewingReport.vendor_ids) && viewingReport.vendor_ids.length > 0 && (
                <div>
                  <Label className="text-muted-foreground">Tagged Vendors</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {viewingReport.vendor_ids.map((vid: string) => (
                      <Badge key={vid} variant="outline" className="gap-1">
                        <Store className="h-3 w-3" />
                        {vendorMap[vid] || 'Vendor'}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <Label className="text-muted-foreground">Attached Files</Label>
                <div className="mt-2 space-y-2">
                  {Array.isArray(viewingReport.files) && viewingReport.files.length > 0 ? (
                    viewingReport.files.map((file: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          <span className="text-sm">{file.name}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" title="View" aria-label={`View ${file.name}`} onClick={() => handleViewFile(file.path)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" title="Download" aria-label={`Download ${file.name}`} onClick={() => handleDownloadFile(file.path, file.name)}>
                            <Download className="h-4 w-4" />
                          </Button>
                          {canDeleteFile(viewingReport) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Delete this file"
                              aria-label={`Delete ${file.name}`}
                              className="text-destructive hover:text-destructive"
                              onClick={() => setFileToDelete({ reportId: viewingReport.id, file })}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted-foreground text-sm">No files attached</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <VendorManagementDialog
        open={showVendorManager}
        onOpenChange={setShowVendorManager}
        branchId={submitBranchId || ''}
        organizationId={submitOrgId || null}
        branchName={branches.find(b => b.id === submitBranchId)?.name}
        onChanged={() => fetchVendorsForBranch(submitBranchId)}
      />
    </div>
  );
}
