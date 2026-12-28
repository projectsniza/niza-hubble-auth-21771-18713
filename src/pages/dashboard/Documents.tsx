import { useState, useEffect, useRef } from 'react';
import { alertsOffReason, alertSwitchChanges, documentAlert, DOCUMENT_ALERT_COLUMNS, type DocumentAlertFields } from '@/lib/documentAlerts';
import { documentAlertsChanged } from '@/lib/dueDocuments';
import { markReplaced, UploadDetailsDialog, uploadDetailColumns, type UploadDetails } from '@/components/documents/DocumentUploadDetails';
import EditRecordButton from '@/components/shared/EditRecordButton';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ShieldX, Upload, FolderPlus, FileText, ChevronRight, Folder, File, 
  Search, Clock, AlertTriangle, Eye, Download, Trash2, Lock, Edit2, Home, FileSignature, ClipboardCheck, Files, Inbox, Bell, BellOff
} from 'lucide-react';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import CreateFolderDialog from '@/components/documents/CreateFolderDialog';
import UploadDocumentDialog from '@/components/documents/UploadDocumentDialog';
import DocumentDetailsDialog from '@/components/documents/DocumentDetailsDialog';
import DocumentSubmissionsTab from '@/components/documents/DocumentSubmissionsTab';
import DocumentRecycleBinTab from '@/components/documents/DocumentRecycleBinTab';
import StaffDocumentAuditTab from '@/components/documents/StaffDocumentAuditTab';
import DeleteDocumentConfirmDialog from '@/components/documents/DeleteDocumentConfirmDialog';
import { useDocumentSubmissions } from '@/hooks/useDocumentSubmissions';
import { ensureEmployeeDocuments, getOrCreateEmployeeFolder } from '@/lib/ensureEmployeeDocuments';
import { deleteFolderToRecycleBin, moveToRecycleBin, getRecycleBinCount } from '@/lib/recycleBin';
import { fetchAllPages } from '@/lib/supabasePagination';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';

const DOCUMENT_COLUMNS = `id, title, file_name, file_path, expiry_date, follow_up_date, created_at, folder_id, ${DOCUMENT_ALERT_COLUMNS}, employee:employees(first_name, last_name, status, deactivation_reason)` as '*';

interface FolderItem {
  id: string;
  name: string;
  path: string;
  folder_type: string;
  parent_id: string | null;
  organization_id: string | null;
  branch_id: string | null;
  employee_id: string | null;
  is_system?: boolean;
  is_deletable?: boolean;
  color?: string;
  employee?: {
    id: string;
    first_name: string;
    last_name: string;
    status: string;
    deactivation_reason?: string | null;
  } | null;
}

interface DocumentItem extends DocumentAlertFields {
  id: string;
  title: string;
  file_name: string;
  file_path: string;
  expiry_date: string | null;
  follow_up_date: string | null;
  created_at: string;
  folder_id: string | null;
  file_type?: string | null;
  file_size?: number | null;
  employee?: { first_name: string; last_name: string; status?: string; deactivation_reason?: string | null } | null;
}

export default function Documents() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const canEditDocuments = isSuperAdmin || user?.role === 'hr' || user?.role === 'manager';
  const [searchParams] = useSearchParams();
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [allDocuments, setAllDocuments] = useState<DocumentItem[]>([]);
  const [totalDocumentCount, setTotalDocumentCount] = useState<number | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [rootFolderId, setRootFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<FolderItem[]>([]);
  const [currentEmployeeFolder, setCurrentEmployeeFolder] = useState<FolderItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const filter = searchParams.get('filter');
    return filter === 'overdue' || filter === 'upcoming' || filter === 'audit-checklist' || filter === 'submissions' ? filter : 'all';
  });
  const [loading, setLoading] = useState(true);
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);
  const [deleteDocPath, setDeleteDocPath] = useState<string | null>(null);
  const [deleteFolderId, setDeleteFolderId] = useState<string | null>(null);
  const [renameFolder, setRenameFolder] = useState<FolderItem | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<DocumentItem | null>(null);
  const [showDocumentDetails, setShowDocumentDetails] = useState(false);
  const [followUpIntervals, setFollowUpIntervals] = useState<number[]>([30]); // Default fallback
  const [isDragging, setIsDragging] = useState(false);
  const [isDropUploading, setIsDropUploading] = useState(false);
  const [recycleBinCount, setRecycleBinCount] = useState(0);
  useEffect(() => { if (isSuperAdmin) getRecycleBinCount().then(setRecycleBinCount).catch(() => {}); }, [isSuperAdmin]);

  const hasAccess = user?.role === 'super_admin' || user?.role === 'hr';
  const { pendingCount: submissionsPendingCount } = useDocumentSubmissions('pending');

  // Resolve root folder dynamically: works even if renamed to "Employee Documents", "emploe documnts", etc.
  const resolveRootFolderUncached = async (): Promise<FolderItem | null> => {
    try {
      const { data: rootCandidates } = await supabase
        .from('folders')
        .select('*')
        .or('folder_type.eq.root,parent_id.is.null')
        .order('created_at', { ascending: true });

      if (rootCandidates && rootCandidates.length > 0) {
        if (rootCandidates.length === 1) return rootCandidates[0];

        // If multiple root candidates exist, pick the one that has child folders
        for (const candidate of rootCandidates) {
          const { count } = await supabase
            .from('folders')
            .select('*', { count: 'exact', head: true })
            .eq('parent_id', candidate.id);
          if (count && count > 0) {
            return candidate;
          }
        }
        return rootCandidates.find(c => c.folder_type === 'root') || rootCandidates[0];
      }

      // Fallback: check by folder_type = 'root'
      const { data: fallbackByType } = await supabase
        .from('folders')
        .select('*')
        .eq('folder_type', 'root')
        .limit(1)
        .maybeSingle();

      return fallbackByType || null;
    } catch (err) {
      console.error('Error resolving root folder:', err);
      return null;
    }
  };

  // Looked up once and shared: the first screen load and the folder load used to each repeat it.
  const rootPromise = useRef<Promise<FolderItem | null> | null>(null);
  const resolveRootFolder = (): Promise<FolderItem | null> => {
    if (!rootPromise.current) {
      rootPromise.current = resolveRootFolderUncached().then((r) => {
        if (!r) rootPromise.current = null; // try again next time if nothing was found
        return r;
      });
    }
    return rootPromise.current;
  };

  const intervalsRef = useRef<number[]>([30]);

  useEffect(() => {
    const initializeRoot = async () => {
      const rootFolder = await resolveRootFolder();
      if (rootFolder) {
        setRootFolderId(rootFolder.id);
        setCurrentFolderId(null);
      }
    };
    initializeRoot();

    // The configured follow-up intervals decide what counts as "upcoming", so read them first,
    // then look up only the documents that are overdue or close to a date (not the whole library).
    const start = async () => {
      const { data } = await supabase
        .from('document_follow_up_settings')
        .select('follow_up_intervals, is_active')
        .is('organization_id', null)
        .maybeSingle();
      let list = [30];
      if (data?.is_active && data.follow_up_intervals?.length > 0) {
        list = data.follow_up_intervals;
        setFollowUpIntervals(list);
      }
      intervalsRef.current = list;
      fetchFlaggedDocuments(list);
    };
    start();
    fetchTotalCount();
  }, []);

  // The cards and the Overdue / Upcoming tabs need only the documents with a date that is already past or
  // within the longest follow-up interval. That is a short list, so it is fetched by the database filter
  // instead of downloading every document in the company on each visit.
  const [flaggedLoading, setFlaggedLoading] = useState(true);
  const flaggedSeq = useRef(0);

  const fetchFlaggedDocuments = async (intervals: number[] = intervalsRef.current) => {
    const seq = ++flaggedSeq.current;
    try {
      const widest = Math.max(...intervals, 0);
      const limit = new Date(Date.now() + widest * 86_400_000).toISOString().slice(0, 10);
      const rows = await fetchAllPages<DocumentItem>((from, to) =>
        supabase
          .from('documents')
          .select(DOCUMENT_COLUMNS)
          .or(`expiry_date.lte.${limit},follow_up_date.lte.${limit}`)
          .eq('alerts_enabled', true)
          .is('replaced_by_id', null)
          .order('expiry_date', { ascending: true, nullsFirst: false })
          .order('id').range(from, to)
      );
      if (seq !== flaggedSeq.current) return;
      setAllDocuments(rows || []);
    } catch (err) {
      console.error('Error fetching overdue / upcoming documents:', err);
    } finally {
      if (seq === flaggedSeq.current) setFlaggedLoading(false);
    }
  };

  const fetchTotalCount = async () => {
    const { count, error } = await supabase.from('documents').select('id', { count: 'exact', head: true });
    if (!error && typeof count === 'number') setTotalDocumentCount(count);
  };

  const fetchAllDocuments = () => {
    fetchTotalCount();
    fetchFlaggedDocuments();
  };

  // Update activeTab when URL filter changes
  useEffect(() => {
    const filter = searchParams.get('filter');
    if (filter === 'overdue' || filter === 'upcoming' || filter === 'audit-checklist' || filter === 'submissions') {
      setActiveTab(filter);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchFoldersAndDocuments();
  }, [currentFolderId, rootFolderId]);

  const foldersSeq = useRef(0);

  const fetchFoldersAndDocuments = async () => {
    const seq = ++foldersSeq.current;
    const stale = () => seq !== foldersSeq.current;
    setLoading(true);
    try {
      // Ensure root folder ID is resolved
      let activeRootId = rootFolderId;
      if (!activeRootId) {
        const root = await resolveRootFolder();
        if (root) {
          activeRootId = root.id;
          setRootFolderId(root.id);
        }
      }

      // If currentFolderId is null, show the root folder
      if (currentFolderId === null) {
        if (activeRootId) {
          const { data: rootFolder } = await supabase
            .from('folders')
            .select('*')
            .eq('id', activeRootId)
            .maybeSingle();
          
          if (stale()) return;
          setFolders(rootFolder ? [rootFolder] : []);
        } else {
          // Fallback: show top-level folders
          const { data: topFolders } = await supabase
            .from('folders')
            .select('*')
            .is('parent_id', null)
            .order('name');
          if (stale()) return;
          setFolders(topFolders || []);
        }
        setDocuments([]);
        setCurrentEmployeeFolder(null);
        setBreadcrumbs([]);
      } else if (currentFolderId) {
        // The folder, its sub-folders, its documents and the breadcrumb trail are independent: ask for them
        // all at once instead of one after another.
        buildBreadcrumbs(currentFolderId, stale);
        const [{ data: currentFolder }, { data: foldersData }, { data: docsData }] = await Promise.all([
          supabase
            .from('folders')
            .select('id, folder_type, employee_id, name, parent_id, organization_id, branch_id, employee:employees(id, first_name, last_name, status, deactivation_reason)')
            .eq('id', currentFolderId)
            .maybeSingle(),
          supabase
            .from('folders')
            .select('*, employee:employees(id, first_name, last_name, status, deactivation_reason)')
            .eq('parent_id', currentFolderId)
            .order('name'),
          supabase
            .from('documents')
            .select(DOCUMENT_COLUMNS)
            .eq('folder_id', currentFolderId)
            .order('created_at', { ascending: false }),
        ]);
        if (stale()) return;

        setCurrentEmployeeFolder(
          currentFolder && (currentFolder.folder_type === 'employee' || currentFolder.employee_id)
            ? (currentFolder as unknown as FolderItem)
            : null
        );

        // Generating the onboarding PDFs can take a while: do it in the background and reload the
        // document list afterwards, so the folder itself opens straight away.
        if (currentFolder?.folder_type === 'employee' && currentFolder?.employee_id) {
          ensureEmployeeDocuments(currentFolder.employee_id, currentFolder.id, user?.id)
            .then(async (res) => {
              if (!res || !res.generatedCount || stale()) return;
              const { data: fresh } = await supabase
                .from('documents')
                .select(DOCUMENT_COLUMNS)
                .eq('folder_id', currentFolderId)
                .order('created_at', { ascending: false });
              if (!stale() && fresh) setDocuments(fresh as any);
            })
            .catch((e) => console.error('ensureEmployeeDocuments failed:', e));
        }

        // Sanitize: Employee folders should never be located directly under root ("Company Documents")
        if (currentFolderId === rootFolderId && foldersData) {
          const misplacedEmpFolders = foldersData.filter(f => f.folder_type === 'employee');
          if (misplacedEmpFolders.length > 0) {
            // Asynchronously heal/relocate misplaced employee folders into their proper branch
            (async () => {
              let relocatedCount = 0;
              for (const empFolder of misplacedEmpFolders) {
                try {
                  let targetEmpId = empFolder.employee_id;
                  if (!targetEmpId) {
                    const parts = empFolder.name.trim().split(/\s+/);
                    const firstPart = parts[0];
                    const { data: matchedEmp } = await supabase
                      .from('employees')
                      .select('id')
                      .ilike('first_name', `%${firstPart}%`)
                      .limit(1)
                      .maybeSingle();
                    if (matchedEmp) targetEmpId = matchedEmp.id;
                  }

                  if (targetEmpId) {
                    await getOrCreateEmployeeFolder(targetEmpId, null, user?.id);
                    relocatedCount++;
                  }
                } catch (err) {
                  console.error('Failed to auto-relocate root employee folder:', err);
                }
              }
              if (relocatedCount > 0) {
                fetchFoldersAndDocuments();
              }
            })();
          }
        }

        // Only display non-employee folders at root level
        const visibleFolders = (foldersData || []).filter(f => {
          if (currentFolderId === rootFolderId && f.folder_type === 'employee') {
            return false;
          }
          return true;
        });
        setFolders(visibleFolders);
        setDocuments((docsData as any) || []);
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      if (!stale()) setLoading(false);
    }
  };

  const buildBreadcrumbs = async (folderId: string, stale: () => boolean = () => false) => {
    const crumbs: FolderItem[] = [];
    let currentId: string | null = folderId;
    
    while (currentId) {
      const { data: folder } = await supabase
        .from('folders')
        .select('*')
        .eq('id', currentId)
        .single();
      
      if (folder) {
        crumbs.unshift(folder);
        currentId = folder.parent_id;
      } else {
        break;
      }
    }
    
    if (!stale()) setBreadcrumbs(crumbs);
  };

  const handleFolderClick = (folderId: string) => {
    setCurrentFolderId(folderId);
  };

  const handleBreadcrumbClick = (folderId: string | null) => {
    // If clicking root or home, go to Company Documents
    if (folderId === null && rootFolderId) {
      setCurrentFolderId(rootFolderId);
    } else {
      setCurrentFolderId(folderId);
    }
  };

  const handleDeleteDocument = async () => {
    if (!deleteDocId) return;
    if (!isSuperAdmin) {
      toast.error('Only a Super Admin can delete documents');
      setDeleteDocId(null);
      return;
    }

    try {
      const docToDelete = documents.find(d => d.id === deleteDocId) || allDocuments.find(d => d.id === deleteDocId);
      const currentFolder = folders.find(f => f.id === currentFolderId);

      await moveToRecycleBin(
        docToDelete || { id: deleteDocId },
        user?.name || user?.email,
        currentFolder ? { name: currentFolder.name, path: currentFolder.path } : undefined
      );

      setDocuments(prev => prev.filter(d => d.id !== deleteDocId));
      setAllDocuments(prev => prev.filter(d => d.id !== deleteDocId));
      setTotalDocumentCount(prev => prev !== null ? Math.max(0, prev - 1) : null);
      getRecycleBinCount().then(setRecycleBinCount).catch(() => {});
      toast.success('Document moved to Recycle Bin (available for 90 days)');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete document');
    } finally {
      setDeleteDocId(null);
      setDeleteDocPath(null);
    }
  };

  const handleRenameFolder = async () => {
    if (!renameFolder || !newFolderName.trim()) return;

    setIsRenaming(true);
    try {
      // Build new path
      const pathParts = (renameFolder.path || renameFolder.name || '').split('/');
      pathParts[pathParts.length - 1] = newFolderName.trim();
      const newPath = pathParts.join('/');

      await updateRecord('folders', renameFolder.id, { name: newFolderName.trim(), path: newPath });

      toast.success('Folder renamed successfully');
      setRenameFolder(null);
      setNewFolderName('');
      await fetchFoldersAndDocuments();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsRenaming(false);
    }
  };

  /** Show a saved change at once, here and in the reminder popup and counters. */
  const applyDocumentChanges = (id: string, changes: Partial<DocumentItem>) => {
    const apply = (d: DocumentItem) => (d.id === id ? { ...d, ...changes } : d);
    setDocuments(prev => prev.map(apply));
    setAllDocuments(prev => prev.map(apply));
    documentAlertsChanged();
    fetchFlaggedDocuments();
  };

  const getDocumentStatus = (doc: DocumentItem) => {
    const alert = documentAlert(doc, Math.max(...followUpIntervals));
    return !alert ? 'normal' : alert.overdue ? 'overdue' : 'upcoming';
  };

  // Only use global documents when the user landed here via the upcoming/overdue
  // route filter (e.g. dashboard widget). Inside an employee/branch folder the
  // Upcoming/Overdue tabs should stay scoped to the current folder's documents.
  const urlFilter = searchParams.get('filter');
  const isFromRoute = urlFilter === 'overdue' || urlFilter === 'upcoming';
  const isOverdueOrUpcoming = activeTab === 'overdue' || activeTab === 'upcoming';
  const docsToFilter = isOverdueOrUpcoming ? allDocuments : documents;
  
  const filteredDocuments = docsToFilter.filter(doc => {
    const matchesSearch = !searchQuery || 
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.file_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.employee && `${doc.employee.first_name} ${doc.employee.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()));
    if (!matchesSearch) return false;
    if (activeTab === 'overdue') return getDocumentStatus(doc) === 'overdue';
    if (activeTab === 'upcoming') return getDocumentStatus(doc) === 'upcoming';
    return true;
  });

  // Filter folders based on search query
  const filteredFolders = folders.filter(folder => 
    !searchQuery || folder.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Use allDocuments for global stats
  const globalOverdueCount = allDocuments.filter(d => getDocumentStatus(d) === 'overdue').length;
  const globalUpcomingCount = allDocuments.filter(d => getDocumentStatus(d) === 'upcoming').length;
  const globalTotalCount = totalDocumentCount !== null ? totalDocumentCount : allDocuments.length;

  // the tabs show the same company-wide numbers as the cards above them
  const overdueCount = globalOverdueCount;
  const upcomingCount = globalUpcomingCount;

  const getFolderStatusBadge = (folder: FolderItem): { label: string; color: string; isDeleted?: boolean; isDeactivated?: boolean } | null => {
    if (folder.folder_type !== 'employee' && !folder.employee_id) return null;

    // Case 1: Employee record was deleted from employees table or unlinked, folder is permanently retained for compliance
    if (folder.folder_type === 'employee' && (!folder.employee || !folder.employee_id || folder.employee?.status === 'deleted')) {
      return {
        label: 'Deleted Employee',
        color: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300',
        isDeleted: true
      };
    }

    const status = folder.employee?.status;
    const reason = folder.employee?.deactivation_reason;

    if (status === 'inactive' || status === 'terminated') {
      const reasonLabels: Record<string, { label: string; color: string }> = {
        temporarily_suspended: {
          label: 'Temporarily Suspended',
          color: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300'
        },
        resigned: {
          label: 'Resigned',
          color: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300'
        },
        end_of_contract: {
          label: 'End of Contract',
          color: 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300'
        },
        redundancy: {
          label: 'Redundancy',
          color: 'bg-pink-100 text-pink-800 border-pink-200 dark:bg-pink-950/40 dark:text-pink-300'
        },
        gross_misconduct: {
          label: 'Gross Misconduct',
          color: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300'
        },
        mutual_agreement: {
          label: 'Mutual Agreement',
          color: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-300'
        }
      };

      if (reason && reasonLabels[reason]) {
        return {
          ...reasonLabels[reason],
          isDeactivated: true
        };
      }

      return {
        label: reason ? reason.replace(/_/g, ' ') : 'Deactivated',
        color: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300',
        isDeactivated: true
      };
    }

    return null;
  };

  const getDocumentOwnerBadge = (doc: DocumentItem) => {
    // Document inside a deleted/deactivated employee's folder, or linked to such an employee
    if (doc.employee?.status) {
      return getFolderStatusBadge({
        folder_type: 'employee',
        employee_id: 'x',
        employee: { id: 'x', first_name: doc.employee.first_name, last_name: doc.employee.last_name, status: doc.employee.status, deactivation_reason: doc.employee.deactivation_reason }
      } as unknown as FolderItem);
    }
    if (currentEmployeeFolder) return getFolderStatusBadge(currentEmployeeFolder);
    return null;
  };

  const isProtectedFolder = (folder: FolderItem) => {
    return folder.is_deletable === false || 
           folder.folder_type === 'root' || 
           folder.folder_type === 'organization' || 
           folder.folder_type === 'branch' || 
           folder.folder_type === 'employee' ||
           Boolean(folder.employee_id);
  };

  const [isDeletingFolder, setIsDeletingFolder] = useState(false);

  const handleDeleteFolder = async () => {
    if (!deleteFolderId) return;

    const target = folders.find(f => f.id === deleteFolderId);
    if (target && isProtectedFolder(target)) {
      toast.error('Employee, branch, organization, and system folders cannot be deleted as they are preserved for compliance history.');
      setDeleteFolderId(null);
      return;
    }

    setIsDeletingFolder(true);
    try {
      const moved = await deleteFolderToRecycleBin(deleteFolderId, isSuperAdmin, user?.name || user?.email);

      setFolders(prev => prev.filter(f => f.id !== deleteFolderId));
      if (moved > 0) {
        fetchAllDocuments();
        getRecycleBinCount().then(setRecycleBinCount).catch(() => {});
      }
      toast.success(moved > 0 ? `Folder deleted. ${moved} document(s) moved to the Recycle Bin for 90 days.` : 'Folder deleted');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsDeletingFolder(false);
      setDeleteFolderId(null);
    }
  };

  // Drag-and-drop file upload directly into the current folder
  const [droppedFiles, setDroppedFiles] = useState<File[] | null>(null);

  const uploadDroppedFiles = async (files: File[], details: UploadDetails[]) => {
    if (!files.length) return;
    if (!currentFolderId) {
      toast.error('Open a folder first to drop files into it');
      return;
    }
    setIsDropUploading(true);
    let success = 0;
    let failed = 0;
    for (const [index, file] of files.entries()) {
      try {
        const newId = crypto.randomUUID();
        const fileExt = file.name.split('.').pop() || 'bin';
        const filePath = `${crypto.randomUUID()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('documents')
          .upload(filePath, file);
        if (uploadError) throw uploadError;

        const { error: dbError } = await supabase.from('documents').insert({
          id: newId,
          ...uploadDetailColumns(details[index]),
          title: file.name.split('.').slice(0, -1).join('.') || file.name,
          file_name: file.name,
          file_path: filePath,
          file_size: file.size,
          file_type: file.type,
          folder_id: currentFolderId,
        });
        if (dbError) throw dbError;
        await markReplaced(details[index].replacesId, newId);
        success++;
      } catch (err: any) {
        console.error('Drop upload failed:', err);
        failed++;
      }
    }
    setIsDropUploading(false);
    setDroppedFiles(null);
    documentAlertsChanged();
    if (success > 0) toast.success(`Uploaded ${success} file(s)`);
    if (failed > 0) toast.error(`${failed} file(s) failed to upload`);
    fetchFoldersAndDocuments();
    fetchAllDocuments();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (currentFolderId) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) setIsDragging(false);
  };

  // Recursively walk a dropped folder via webkitGetAsEntry
  const collectFiles = async (entry: any, path = ''): Promise<File[]> => {
    return new Promise((resolve) => {
      if (entry.isFile) {
        entry.file((file: File) => {
          // Preserve relative path in name if inside a folder
          const finalName = path ? `${path}${file.name}` : file.name;
          const named = path
            ? Object.assign(file.slice(0, file.size, file.type), { name: finalName }) as File
            : file;
          resolve([named as File]);
        });
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        reader.readEntries(async (entries: any[]) => {
          const all: File[] = [];
          for (const ent of entries) {
            const sub = await collectFiles(ent, `${path}${entry.name}/`);
            all.push(...sub);
          }
          resolve(all);
        });
      } else {
        resolve([]);
      }
    });
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (!currentFolderId) {
      toast.error('Open a folder first to drop files into it');
      return;
    }

    const items = e.dataTransfer.items;
    let files: File[] = [];
    if (items && items.length && (items[0] as any).webkitGetAsEntry) {
      const entries = Array.from(items)
        .map((it: any) => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null))
        .filter(Boolean);
      for (const entry of entries) {
        const sub = await collectFiles(entry);
        files.push(...sub);
      }
    } else {
      files = Array.from(e.dataTransfer.files || []);
    }

    if (files.length === 0) return;
    setDroppedFiles(files);
  };

  if (!hasAccess) {
    return (
      <div className="p-8">
        <Alert variant="destructive">
          <ShieldX className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access the Documents module.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-white/70 bg-white/40 px-6 md:px-10 pt-8 pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div className="text-left">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Documents</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage all company and employee documents</p>
          </div>
          {/* Upload / New Folder only make sense inside a folder, not on the top-level list */}
          {currentFolderId !== null && (
            <div className="flex gap-2">
              <Button onClick={() => setShowUpload(true)} className="gap-2">
                <Upload className="h-4 w-4" />
                Upload
              </Button>
              <Button onClick={() => setShowCreateFolder(true)} variant="outline" className="gap-2">
                <FolderPlus className="h-4 w-4" />
                New Folder
              </Button>
            </div>
          )}
        </div>

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm mb-4">
          {/* Home icon to return to root folder view */}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setCurrentFolderId(null)}
            title="Go to root"
          >
            <Home className="h-4 w-4" />
          </Button>
          {breadcrumbs.length > 0 && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          {breadcrumbs.map((crumb, index) => (
            <div key={crumb.id} className="flex items-center gap-2">
              {index > 0 && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              <Button
                variant="link"
                className={`h-auto p-0 ${index === breadcrumbs.length - 1 ? 'text-foreground font-medium' : 'text-primary'}`}
                onClick={() => handleBreadcrumbClick(crumb.id)}
              >
                {crumb.folder_type === 'root' && <Lock className="h-3 w-3 mr-1 inline" />}
                {crumb.name}
              </Button>
            </div>
          ))}
        </div>

        {/* Stats - Clickable to filter */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <Card 
            className="p-4 cursor-pointer rounded-xl shadow-none hover:border-destructive/40 hover:bg-destructive/5 transition-colors"
            onClick={() => setActiveTab('overdue')}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{globalOverdueCount}</p>
                <p className="text-xs text-muted-foreground">Overdue Documents</p>
              </div>
            </div>
          </Card>
          <Card 
            className="p-4 cursor-pointer rounded-xl shadow-none hover:border-yellow-500/40 hover:bg-yellow-500/5 transition-colors"
            onClick={() => setActiveTab('upcoming')}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{globalUpcomingCount}</p>
                <p className="text-xs text-muted-foreground">Upcoming Follow-ups</p>
              </div>
            </div>
          </Card>
          <Card 
            className="p-4 cursor-pointer rounded-xl shadow-none hover:border-primary/40 hover:bg-primary/5 transition-colors"
            onClick={() => setActiveTab('all')}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{globalTotalCount}</p>
                <p className="text-xs text-muted-foreground">Total Documents</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Search */}
        <div className="relative max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Tabs and Content */}
      <div
        className="flex-1 px-6 md:px-10 py-8 overflow-auto relative"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="absolute inset-4 z-50 pointer-events-none rounded-xl border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-primary">
              <Upload className="h-12 w-12 animate-bounce" />
              <p className="text-lg font-semibold">
                {currentFolderId ? 'Drop files or folders to upload' : 'Open a folder first'}
              </p>
              <p className="text-sm text-primary/80">
                Files will be uploaded to the current folder
              </p>
            </div>
          </div>
        )}
        {isDropUploading && (
          <div className="absolute top-6 right-6 z-50 bg-background border border-border rounded-lg shadow-lg px-4 py-2 flex items-center gap-2">
            <NizaLoaderInline />
            <span className="text-sm text-foreground">Uploading...</span>
          </div>
        )}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
          <TabsList className="flex h-auto w-full flex-wrap items-center justify-start gap-3 rounded-2xl border border-white/80 bg-white/60 p-3 shadow-sm backdrop-blur">
            <TabsTrigger value="all" className="group gap-2.5 rounded-xl border border-border/70 bg-white/80 px-3.5 py-2.5 text-sm font-semibold text-foreground/80 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:shadow-md data-[state=active]:border-transparent data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-accent data-[state=active]:text-white data-[state=active]:shadow-[0_10px_22px_-8px_rgba(6,95,70,0.6)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white"><Files className="h-4 w-4" /></span>
              <span>All Documents</span>
              <span className="min-w-[24px] rounded-full px-2 py-0.5 text-center text-[11px] font-bold leading-none group-data-[state=active]:bg-white/25 group-data-[state=active]:text-white bg-primary/10 text-primary">{globalTotalCount}</span>
            </TabsTrigger>
            <TabsTrigger value="audit-checklist" className="group gap-2.5 rounded-xl border border-border/70 bg-white/80 px-3.5 py-2.5 text-sm font-semibold text-foreground/80 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:shadow-md data-[state=active]:border-transparent data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-accent data-[state=active]:text-white data-[state=active]:shadow-[0_10px_22px_-8px_rgba(6,95,70,0.6)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white"><ClipboardCheck className="h-4 w-4" /></span>
              <span>Staff Document Checklist</span>
              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-emerald-700 group-data-[state=active]:bg-white/25 group-data-[state=active]:text-white">Audit</span>
              
            </TabsTrigger>
            <TabsTrigger value="overdue" className="group gap-2.5 rounded-xl border border-border/70 bg-white/80 px-3.5 py-2.5 text-sm font-semibold text-foreground/80 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:shadow-md data-[state=active]:border-transparent data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-accent data-[state=active]:text-white data-[state=active]:shadow-[0_10px_22px_-8px_rgba(6,95,70,0.6)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white"><AlertTriangle className="h-4 w-4" /></span>
              <span>Overdue</span>
              <span className={`min-w-[24px] rounded-full px-2 py-0.5 text-center text-[11px] font-bold leading-none group-data-[state=active]:bg-white/25 group-data-[state=active]:text-white ${overdueCount > 0 ? 'bg-rose-500/15 text-rose-700' : 'bg-muted text-muted-foreground'}`}>{overdueCount}</span>
            </TabsTrigger>
            <TabsTrigger value="upcoming" className="group gap-2.5 rounded-xl border border-border/70 bg-white/80 px-3.5 py-2.5 text-sm font-semibold text-foreground/80 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:shadow-md data-[state=active]:border-transparent data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-accent data-[state=active]:text-white data-[state=active]:shadow-[0_10px_22px_-8px_rgba(6,95,70,0.6)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white"><Clock className="h-4 w-4" /></span>
              <span>Upcoming</span>
              <span className={`min-w-[24px] rounded-full px-2 py-0.5 text-center text-[11px] font-bold leading-none group-data-[state=active]:bg-white/25 group-data-[state=active]:text-white ${upcomingCount > 0 ? 'bg-amber-500/15 text-amber-700' : 'bg-muted text-muted-foreground'}`}>{upcomingCount}</span>
            </TabsTrigger>
            {user?.role === 'super_admin' && (
            <TabsTrigger value="submissions" className="group gap-2.5 rounded-xl border border-border/70 bg-white/80 px-3.5 py-2.5 text-sm font-semibold text-foreground/80 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:shadow-md data-[state=active]:border-transparent data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-accent data-[state=active]:text-white data-[state=active]:shadow-[0_10px_22px_-8px_rgba(6,95,70,0.6)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white"><Inbox className="h-4 w-4" /></span>
              <span>Submissions</span>
              <span className={`min-w-[24px] rounded-full px-2 py-0.5 text-center text-[11px] font-bold leading-none group-data-[state=active]:bg-white/25 group-data-[state=active]:text-white ${submissionsPendingCount > 0 ? 'bg-blue-500/15 text-blue-700' : 'bg-muted text-muted-foreground'}`}>{submissionsPendingCount}</span>
            </TabsTrigger>
            )}
            {isSuperAdmin && (
            <TabsTrigger value="recycle-bin" className="group gap-2.5 rounded-xl border border-border/70 bg-white/80 px-3.5 py-2.5 text-sm font-semibold text-foreground/80 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:shadow-md data-[state=active]:border-transparent data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-accent data-[state=active]:text-white data-[state=active]:shadow-[0_10px_22px_-8px_rgba(6,95,70,0.6)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white"><Trash2 className="h-4 w-4" /></span>
              <span>Recycle Bin</span>
              <span className="min-w-[24px] rounded-full px-2 py-0.5 text-center text-[11px] font-bold leading-none group-data-[state=active]:bg-white/25 group-data-[state=active]:text-white bg-muted text-muted-foreground">{recycleBinCount}</span>
            </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        {activeTab === 'audit-checklist' ? (
          <StaffDocumentAuditTab />
        ) : activeTab === 'recycle-bin' && isSuperAdmin ? (
          <DocumentRecycleBinTab
            onDocumentRestored={() => {
              fetchFoldersAndDocuments();
              getRecycleBinCount().then(setRecycleBinCount).catch(() => {});
            }}
          />
        ) : activeTab === 'submissions' && user?.role === 'super_admin' ? (
          <DocumentSubmissionsTab />
        ) : (isOverdueOrUpcoming ? flaggedLoading : loading) ? (
          <div className="flex items-center justify-center h-40">
            <NizaLoaderInline />
          </div>
        ) : (
          <>
            {/* Folders - only show on 'all' tab */}
            {filteredFolders.length > 0 && activeTab === 'all' && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-muted-foreground mb-3">Folders ({filteredFolders.length})</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {filteredFolders.map((folder) => {
                    const isProtected = isProtectedFolder(folder);
                    const statusBadge = getFolderStatusBadge(folder);
                    return (
                      <Card
                        key={folder.id}
                        className={`p-4 cursor-pointer hover:bg-muted/50 transition-colors group ${
                          statusBadge?.isDeactivated 
                            ? 'border-red-200/70 bg-red-50/15 dark:border-red-900/40 dark:bg-red-950/10' 
                            : statusBadge?.isDeleted
                            ? 'border-slate-300/70 bg-slate-50/30 dark:border-slate-800 dark:bg-slate-900/20'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div onClick={() => handleFolderClick(folder.id)} className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="relative flex-shrink-0">
                              <Folder 
                                className="h-8 w-8" 
                                style={{ 
                                  color: statusBadge?.isDeactivated 
                                    ? '#EF4444' 
                                    : statusBadge?.isDeleted 
                                    ? '#94A3B8' 
                                    : (folder.color || '#3B82F6') 
                                }} 
                              />
                              {isProtected && (
                                <Lock className="h-3 w-3 text-muted-foreground absolute -bottom-1 -right-1" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0 space-y-0.5">
                              <p className="font-medium text-foreground truncate text-sm">{folder.name}</p>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[11px] text-muted-foreground capitalize">
                                  {folder.folder_type === 'root' ? 'Root folder' : folder.folder_type}
                                </span>
                                {statusBadge && (
                                  <Badge className={`text-[10px] px-1.5 py-0 h-4 border font-normal ${statusBadge.color}`}>
                                    {statusBadge.label}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                          {/* Action buttons */}
                          <div className="flex gap-1 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-within:opacity-100 transition-opacity">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRenameFolder(folder);
                                setNewFolderName(folder.name);
                              }}
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            {!isProtected && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteFolderId(folder.id);
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Documents */}
            {filteredDocuments.length > 0 ? (
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-3">
                  Documents ({filteredDocuments.length})
                  {isOverdueOrUpcoming && <span className="ml-2 text-xs">• All {activeTab} documents, company-wide. Click one to open its folder.</span>}
                </h3>
                <div className="space-y-2">
                  {filteredDocuments.map((doc) => {
                    const status = getDocumentStatus(doc);
                    const offReason = alertsOffReason(doc);
                    return (
                      <Card 
                        key={doc.id} 
                        className="p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => {
                          // Navigate to the document's folder
                          if (isOverdueOrUpcoming && doc.folder_id) {
                            setCurrentFolderId(doc.folder_id);
                            setActiveTab('all');
                          }
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <File className="h-8 w-8 text-muted-foreground" />
                            <div>
                              <p className="font-medium text-foreground">{doc.title}</p>
                              <div className="flex items-center gap-2">
                                <p className="text-sm text-muted-foreground">{doc.file_name}</p>
                                {doc.employee && (
                                  <span className="text-sm text-primary">• {doc.employee.first_name} {doc.employee.last_name}</span>
                                )}
                                {(() => {
                                  const ownerBadge = getDocumentOwnerBadge(doc);
                                  return ownerBadge ? (
                                    <Badge className={`text-[10px] px-1.5 py-0 h-4 border font-normal ${ownerBadge.color}`}>
                                      {ownerBadge.label}
                                    </Badge>
                                  ) : null;
                                })()}
                              </div>
                              <div className="flex gap-2 mt-1 flex-wrap">
                                {(() => {
                                  const title = (doc.title || '').toLowerCase();
                                  const path = (doc.file_path || '').toLowerCase();
                                  const name = (doc.file_name || '').toLowerCase();
                                  const isSignedDoc = 
                                    path.includes('/signed-documents/') || 
                                    path.includes('/contracts/') ||
                                    title.includes('signed document') ||
                                    title.includes('signed employment contract') ||
                                    title.includes('physical signed') ||
                                    title.includes('(signed document)') ||
                                    name.includes('signed_doc_') ||
                                    title.startsWith('signed ');
                                  
                                  return isSignedDoc ? (
                                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800 gap-1 text-[11px] font-semibold">
                                      <FileSignature className="h-3 w-3" />
                                      Signed Document
                                    </Badge>
                                  ) : null;
                                })()}
                                {doc.follow_up_date && (
                                  <Badge variant={status === 'overdue' ? 'destructive' : status === 'upcoming' ? 'secondary' : 'outline'}>
                                    Follow-up: {format(new Date(doc.follow_up_date), 'dd MMM yyyy')}
                                  </Badge>
                                )}
                                {doc.expiry_date && (
                                  <Badge variant="outline">
                                    Expires: {format(new Date(doc.expiry_date), 'dd MMM yyyy')}
                                  </Badge>
                                )}
                                {offReason && (
                                  <Badge variant="outline" className="gap-1 text-muted-foreground">
                                    <BellOff className="h-3 w-3" />
                                    {offReason === 'replaced' ? 'Replaced by a newer document' : offReason === 'completed' ? 'Marked complete' : 'Reminders off'}
                                  </Badge>
                                )}
                                {isOverdueOrUpcoming && doc.folder_id && (
                                  <Badge variant="secondary" className="gap-1">
                                    <Folder className="h-3 w-3" />
                                    Click to view in folder
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={() => {
                                setSelectedDocument(doc);
                                setShowDocumentDetails(true);
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={async () => {
                                const { data } = await supabase.storage
                                  .from('documents')
                                  .createSignedUrl(doc.file_path, 60);
                                if (data?.signedUrl) window.open(data.signedUrl, '_blank');
                              }}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            {canEditDocuments && (
                              <Button
                                variant="ghost"
                                size="icon"
                                title={offReason ? 'Reminders are off. Turn them on' : 'Reminders are on. Turn them off'}
                                aria-label={offReason ? 'Turn reminders on' : 'Turn reminders off'}
                                onClick={async () => {
                                  const changes = alertSwitchChanges(!!offReason);
                                  try {
                                    await updateRecord('documents', doc.id, changes);
                                    applyDocumentChanges(doc.id, changes);
                                    toast.success(offReason ? 'Reminders turned on for this document' : 'Reminders turned off for this document');
                                  } catch (error) {
                                    toast.error(changeErrorMessage(error, 'Could not change the reminders'));
                                  }
                                }}
                              >
                                {offReason ? <BellOff className="h-4 w-4 text-muted-foreground" /> : <Bell className="h-4 w-4" />}
                              </Button>
                            )}
                            {canEditDocuments && (
                              <EditRecordButton
                                label="Edit document details"
                                title="Edit Document"
                                fields={[
                                  { key: 'title', label: 'Title', required: true },
                                  { key: 'expiry', label: 'Expiry Date', type: 'date' },
                                  { key: 'followUp', label: 'Follow-up Date', type: 'date' },
                                ]}
                                initial={{ title: doc.title, expiry: doc.expiry_date || '', followUp: doc.follow_up_date || '' }}
                                successMessage="Document updated"
                                onSave={async v => {
                                  const changes = {
                                    title: String(v.title).trim(),
                                    expiry_date: String(v.expiry) || null,
                                    follow_up_date: String(v.followUp) || null,
                                  };
                                  await updateRecord('documents', doc.id, changes);
                                  applyDocumentChanges(doc.id, changes);
                                }}
                              />
                            )}
                            {isSuperAdmin && (
                              <Button 
                                variant="ghost" 
                                size="icon"
                                onClick={() => {
                                  setDeleteDocId(doc.id);
                                  setDeleteDocPath(doc.file_path);
                                }}
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ) : isOverdueOrUpcoming ? (
              <Card className="p-12 text-center">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                    {activeTab === 'overdue' ? <AlertTriangle className="h-8 w-8 text-primary" /> : <Clock className="h-8 w-8 text-primary" />}
                  </div>
                  <h3 className="text-xl font-semibold text-foreground">
                    {searchQuery ? 'No matches' : activeTab === 'overdue' ? 'No overdue documents' : 'No upcoming follow-ups'}
                  </h3>
                  <p className="text-muted-foreground">
                    {activeTab === 'overdue' ? 'Nothing has passed its expiry or follow-up date.' : 'Nothing is due within the follow-up intervals.'}
                  </p>
                </div>
              </Card>
            ) : filteredFolders.length === 0 && activeTab === 'all' ? (
              <Card className="p-12 text-center">
                <div className="flex flex-col items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                    <Folder className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-foreground mb-2">No documents yet</h3>
                    <p className="text-muted-foreground mb-4">
                      Documents will appear here once organizations and employees are created.
                    </p>
                  </div>
                  {currentFolderId !== null && (
                    <div className="flex gap-2">
                      <Button onClick={() => setShowCreateFolder(true)} className="gap-2">
                        <FolderPlus className="h-4 w-4" />
                        Create Folder
                      </Button>
                      <Button onClick={() => setShowUpload(true)} variant="outline" className="gap-2">
                        <Upload className="h-4 w-4" />
                        Upload Document
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ) : null}
          </>
        )}
      </div>

      {/* Dialogs */}
      <CreateFolderDialog 
        open={showCreateFolder} 
        onOpenChange={setShowCreateFolder}
        parentFolderId={currentFolderId}
        onSuccess={fetchFoldersAndDocuments}
      />
      
      <UploadDocumentDialog
        open={showUpload}
        onOpenChange={setShowUpload}
        folderId={currentFolderId}
        onSuccess={() => {
          fetchFoldersAndDocuments();
          fetchAllDocuments();
        }}
      />

      <UploadDetailsDialog
        items={droppedFiles && droppedFiles.map((file, index) => ({ key: `${index}-${file.name}`, name: file.name }))}
        title={droppedFiles?.length === 1 ? 'Upload 1 file' : `Upload ${droppedFiles?.length || 0} files`}
        description="Set an expiry date to be reminded before a document runs out."
        confirmText="Upload"
        folderId={currentFolderId}
        onCancel={() => setDroppedFiles(null)}
        onConfirm={details => droppedFiles && uploadDroppedFiles(droppedFiles, details)}
      />

      {/* Delete Document Confirmation (Big Box Popup with 90-Day Retrieval Guarantee) */}
      {(() => {
        const docToDelete = documents.find(d => d.id === deleteDocId) || allDocuments.find(d => d.id === deleteDocId);
        const folderOfDoc = folders.find(f => f.id === (docToDelete?.folder_id || currentFolderId));
        return (
          <DeleteDocumentConfirmDialog
            open={!!deleteDocId}
            onOpenChange={(open) => {
              if (!open) {
                setDeleteDocId(null);
                setDeleteDocPath(null);
              }
            }}
            documentName={docToDelete?.title || docToDelete?.file_name}
            documentType={docToDelete?.file_type}
            documentSize={docToDelete?.file_size}
            folderName={folderOfDoc?.name}
            onConfirm={handleDeleteDocument}
          />
        );
      })()}

      {/* Delete Folder Confirmation */}
      <AlertDialog open={!!deleteFolderId} onOpenChange={() => !isDeletingFolder && setDeleteFolderId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Folder</AlertDialogTitle>
            <AlertDialogDescription>
              {isSuperAdmin
                ? 'This folder and its subfolders will be deleted. Documents inside are moved to the Recycle Bin, where they can be restored for 90 days.'
                : 'This folder and its subfolders will be deleted. If there are documents inside, only a Super Admin can delete it.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDeleteFolder(); }}
              disabled={isDeletingFolder}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeletingFolder ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rename Folder Dialog */}
      <Dialog open={!!renameFolder} onOpenChange={(open) => { if (!open) { setRenameFolder(null); setNewFolderName(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Folder</DialogTitle>
            <DialogDescription>
              Enter a new name for the folder.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="folder-name">Folder Name</Label>
            <Input
              id="folder-name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Enter folder name"
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRenameFolder(null); setNewFolderName(''); }}>
              Cancel
            </Button>
            <Button onClick={handleRenameFolder} disabled={isRenaming || !newFolderName.trim()}>
              {isRenaming ? 'Renaming...' : 'Rename'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document Details Dialog */}
      <DocumentDetailsDialog
        open={showDocumentDetails}
        onOpenChange={setShowDocumentDetails}
        document={selectedDocument}
      />
    </div>
  );
}
