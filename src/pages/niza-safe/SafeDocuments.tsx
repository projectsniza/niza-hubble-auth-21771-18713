import { useState, useEffect, useRef } from 'react';
import LoadError from '@/components/shared/LoadError';
import EditRecordButton from '@/components/shared/EditRecordButton';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import { fetchAllPages } from '@/lib/supabasePagination';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Search, FolderOpen, FileText, Upload, Download, Trash2, FolderPlus, 
  ChevronRight, Home, Folder, Eye 
} from "lucide-react";
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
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
import DeleteDocumentConfirmDialog from '@/components/documents/DeleteDocumentConfirmDialog';
import { moveToRecycleBin } from '@/lib/recycleBin';

interface FolderItem {
  id: string;
  name: string;
  path: string;
  parent_id: string | null;
  color?: string;
  folder_type: string;
  organization_id?: string | null;
  branch_id?: string | null;
}

interface DocumentItem {
  id: string;
  title: string;
  file_name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  folder_id: string | null;
  created_at: string;
}

const FOLDER_COLORS = [
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Red', value: '#EF4444' },
  { name: 'Pink', value: '#EC4899' },
  { name: 'Orange', value: '#F97316' },
  { name: 'Green', value: '#10B981' },
  { name: 'Cyan', value: '#06B6D4' },
  { name: 'Purple', value: '#8B5CF6' },
];

export default function SafeDocuments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<FolderItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Dialogs
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [deleteFolderId, setDeleteFolderId] = useState<string | null>(null);
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);
  const [deleteDocPath, setDeleteDocPath] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Form states
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0].value);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');

  // All roles that can manage within their scope
  const isSuperAdmin = user?.role === 'super_admin';
  const isHR = user?.role === 'hr';
  const isManager = user?.role === 'manager';
  const isAdmin = isSuperAdmin || isHR || isManager;

  useEffect(() => {
    fetchFoldersAndDocuments();
  }, [currentFolderId]);

  const latestLoad = useRef(0);
  const fetchFoldersAndDocuments = async () => {
    const load = ++latestLoad.current;
    // Opening another folder before this one has loaded must not mix the two.
    const stale = () => load !== latestLoad.current;
    setIsLoading(true);
    try {
      if (currentFolderId === null) {
        // Root level: show scoped safety folders
        let scopedFolders: FolderItem[] = [];
        if (isSuperAdmin) {
          const { data: safetyRoot, error: rootError } = await supabase.from('folders')
            .select('id').eq('path', 'Safety Documents').eq('folder_type', 'root').limit(1).maybeSingle();
          if (rootError) throw rootError;
          if (safetyRoot) {
            const { data, error } = await supabase.from('folders')
              .select('*').eq('parent_id', safetyRoot.id).eq('folder_type', 'safety_organization').order('name');
            if (error) throw error;
            scopedFolders = data || [];
          }
        } else if (isHR) {
          if (user?.organizationId) {
            // HR with org scope: show the safety_organization folder for their org
            const { data, error } = await supabase.from('folders')
              .select('*').eq('organization_id', user.organizationId)
              .in('folder_type', ['safety_organization', 'safety_branch']).order('name');
            if (error) throw error;
            scopedFolders = data || [];
          }
        } else if (isManager) {
          if (user?.branchId) {
            const { data, error } = await supabase.from('folders')
              .select('*').eq('branch_id', user.branchId).eq('folder_type', 'safety_branch').order('name');
            if (error) throw error;
            scopedFolders = data || [];
          }
        } else {
          // Employee sees their branch folder
          if (user?.branchId) {
            const { data, error } = await supabase.from('folders')
              .select('*').eq('branch_id', user.branchId).eq('folder_type', 'safety_branch').order('name');
            if (error) throw error;
            scopedFolders = data || [];
          }
        }
        // Also include custom folders marked show_in_safety at root (legacy)
        const { data: customFolders, error: customError } = await supabase.from('folders')
          .select('*').eq('show_in_safety', true).is('parent_id', null)
          .not('folder_type', 'eq', 'root').not('folder_type', 'eq', 'safety_organization').not('folder_type', 'eq', 'safety_branch')
          .order('name');
        if (customError) throw customError;
        if (stale()) return;
        setFolders([...scopedFolders, ...(customFolders || [])]);
      } else {
        // Inside a folder - show children
        const { data: foldersData, error: foldersError } = await supabase.from('folders')
          .select('*').eq('parent_id', currentFolderId).order('name');
        if (foldersError) throw foldersError;
        if (stale()) return;
        setFolders(foldersData || []);
      }
      // Fetch documents in current folder
      if (currentFolderId) {
        const docsData = await fetchAllPages<any>((from, to) =>
          supabase
            .from('documents')
            .select('*')
            .eq('folder_id', currentFolderId)
            .order('created_at', { ascending: false })
            .order('id')
            .range(from, to)
        );
        if (stale()) return;
        setDocuments(docsData);
      } else {
        setDocuments([]);
      }

      // Build breadcrumbs
      if (currentFolderId) {
        await buildBreadcrumbs(currentFolderId, stale);
      } else {
        setBreadcrumbs([]);
      }
      setLoadFailed(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      if (!stale()) setLoadFailed(true);
    } finally {
      if (!stale()) setIsLoading(false);
    }
  };

  const buildBreadcrumbs = async (folderId: string, stale: () => boolean) => {
    const crumbs: FolderItem[] = [];
    let currentId: string | null = folderId;

    while (currentId) {
      const { data: folder } = await supabase
        .from('folders')
        .select('*')
        .eq('id', currentId)
        .single();

      if (folder) {
        // Stop at the Safety Documents root - don't include it
        if (folder.folder_type === 'root') break;
        crumbs.unshift(folder);
        currentId = folder.parent_id;
      } else {
        break;
      }
    }

    if (!stale()) setBreadcrumbs(crumbs);
  };

  const handleCreateFolder = async () => {
    if (busy) return;
    const name = newFolderName.trim();
    if (!name) {
      toast({ title: "Error", description: "Please enter a folder name", variant: "destructive" });
      return;
    }

    setBusy(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      const parentId = currentFolderId;
      let path = name;
      // A folder inside a store's folder belongs to that store too, or the store cannot open it.
      let organizationId: string | null = null;
      let branchId: string | null = null;

      if (parentId) {
        const { data: parentFolder, error: parentError } = await supabase
          .from('folders')
          .select('path, organization_id, branch_id')
          .eq('id', parentId)
          .single();

        if (parentError) throw parentError;
        path = `${parentFolder.path}/${name}`;
        organizationId = parentFolder.organization_id;
        branchId = parentFolder.branch_id;
      }

      const { error } = await supabase.from('folders').insert({
        name,
        path,
        parent_id: parentId,
        organization_id: organizationId,
        branch_id: branchId,
        folder_type: 'general',
        color: newFolderColor,
        show_in_safety: true,
        created_by: authUser?.id,
      });

      if (error) throw error;

      toast({ title: "Success", description: "Folder created successfully" });
      setShowCreateFolder(false);
      setNewFolderName('');
      setNewFolderColor(FOLDER_COLORS[0].value);
      fetchFoldersAndDocuments();
    } catch (error) {
      toast({ title: "Error", description: changeErrorMessage(error, 'Could not create the folder'), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleRenameFolder = async (folder: FolderItem, value: string) => {
    const name = value.trim();
    const parts = (folder.path || folder.name).split('/');
    parts[parts.length - 1] = name;
    await updateRecord('folders', folder.id, { name, path: parts.join('/') });
    fetchFoldersAndDocuments();
  };

  const handleUpload = async () => {
    if (busy || !currentFolderId) return;
    if (!uploadFile || !uploadTitle.trim()) {
      toast({ title: "Error", description: "Please provide title and file", variant: "destructive" });
      return;
    }

    setBusy(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();

      // Upload file to storage
      const fileExt = uploadFile.name.split('.').pop();
      const filePath = `safety-documents/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, uploadFile);

      if (uploadError) throw uploadError;

      // Create document record
      const { error: docError } = await supabase.from('documents').insert({
        title: uploadTitle.trim(),
        file_name: uploadFile.name,
        file_path: filePath,
        file_type: uploadFile.type,
        file_size: uploadFile.size,
        folder_id: currentFolderId,
        uploaded_by: authUser?.id,
      });

      if (docError) {
        // Do not leave a stored file that no list shows.
        await supabase.storage.from('documents').remove([filePath]);
        throw docError;
      }

      toast({ title: "Success", description: "Document uploaded successfully" });
      setShowUploadDialog(false);
      setUploadFile(null);
      setUploadTitle('');
      fetchFoldersAndDocuments();
    } catch (error) {
      toast({ title: "Error", description: changeErrorMessage(error, 'Could not upload the document'), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    try {
      const { data, error } = await supabase.storage
        .from('documents')
        .download(doc.file_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.file_name;
      a.click();
      URL.revokeObjectURL(url);

      toast({ title: "Success", description: "Download started" });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handlePreview = async (doc: DocumentItem) => {
    try {
      const { data, error } = await supabase.storage
        .from('documents')
        .createSignedUrl(doc.file_path, 3600);

      if (error) throw error;

      if (data?.signedUrl) {
        setPreviewUrl(data.signedUrl);
        setPreviewDoc(doc);
      }
    } catch (error: any) {
      toast({ title: "Error", description: "Could not load preview", variant: "destructive" });
    }
  };

  const isImageFile = (doc: DocumentItem) => {
    const imageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    return doc.file_type && imageTypes.includes(doc.file_type);
  };

  const isPdfFile = (doc: DocumentItem) => {
    return doc.file_type === 'application/pdf' || doc.file_name.toLowerCase().endsWith('.pdf');
  };

  const isVideoFile = (doc: DocumentItem) => {
    const videoTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
    return doc.file_type && videoTypes.includes(doc.file_type);
  };

  const handleDeleteDocument = async () => {
    if (!deleteDocId) return;

    try {
      const docToDelete = documents.find(d => d.id === deleteDocId);
      // The open folder is the last step of the path; the folder list only holds what is inside it.
      const currentFolder = breadcrumbs.find(f => f.id === currentFolderId);

      if (docToDelete) {
        await moveToRecycleBin(
          docToDelete,
          user?.name || user?.email,
          currentFolder ? { name: currentFolder.name, path: currentFolder.path } : undefined
        );
      } else {
        throw new Error('This document is no longer in the folder. Please refresh the page.');
      }

      toast({ title: "Moved to Recycle Bin", description: "Document moved to Recycle Bin (retrievable for up to 90 days)" });
      setDeleteDocId(null);
      setDeleteDocPath(null);
      fetchFoldersAndDocuments();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteFolder = async () => {
    if (!deleteFolderId) return;

    try {
      // Deleting a folder would erase everything in it for good, without the Recycle Bin.
      const [files, inner] = await Promise.all([
        supabase.from('documents').select('id', { count: 'exact', head: true }).eq('folder_id', deleteFolderId),
        supabase.from('folders').select('id', { count: 'exact', head: true }).eq('parent_id', deleteFolderId),
      ]);
      if (files.error) throw files.error;
      if (inner.error) throw inner.error;
      if (files.count || inner.count) {
        toast({
          title: 'Folder is not empty',
          description: `It still holds ${files.count || 0} document(s) and ${inner.count || 0} folder(s). Delete those first.`,
          variant: 'destructive',
        });
        setDeleteFolderId(null);
        return;
      }
      await deleteRecord('folders', deleteFolderId);

      toast({ title: "Success", description: "Folder deleted" });
      setDeleteFolderId(null);
      fetchFoldersAndDocuments();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return '-';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const openFolder = (id: string | null) => {
    setSearchTerm('');
    setCurrentFolderId(id);
  };

  const isProtectedFolder = (folder: FolderItem) => {
    return folder.folder_type === 'root' || folder.folder_type === 'safety_organization' || folder.folder_type === 'safety_branch';
  };

  const q = searchTerm.trim().toLowerCase();
  const filteredFolders = folders.filter(folder => folder.name.toLowerCase().includes(q));
  const filteredDocuments = documents.filter(doc =>
    (doc.title || '').toLowerCase().includes(q) || (doc.file_name || '').toLowerCase().includes(q)
  );
  // Files always live in a folder, and a store account can only add folders inside its own.
  const canUpload = isAdmin && currentFolderId !== null;
  const canAddFolder = isAdmin && (currentFolderId !== null || isSuperAdmin || isHR);

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">Safety Documents</h1>
          <p className="text-muted-foreground">Manage safety-related documents and folders</p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Button 
              onClick={() => setShowUploadDialog(true)}
              disabled={!canUpload}
              title={canUpload ? undefined : 'Open a folder first'}
              className="bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white shadow-lg"
            >
              <Upload className="h-4 w-4 mr-2" />
              Upload
            </Button>
            {canAddFolder && (
              <Button 
                onClick={() => setShowCreateFolder(true)}
                variant="outline"
              >
                <FolderPlus className="h-4 w-4 mr-2" />
                New Folder
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm mb-6">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={() => openFolder(null)}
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
              onClick={() => openFolder(crumb.id)}
            >
              {crumb.name}
            </Button>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={currentFolderId ? 'Search this folder...' : 'Search folders...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {loadFailed ? (
        <Card><LoadError what="the safety documents" onRetry={fetchFoldersAndDocuments} /></Card>
      ) : isLoading ? (
        <div className="flex items-center justify-center h-40">
          <NizaLoaderInline />
        </div>
      ) : (
        <>
          {/* Folders */}
          {!currentFolderId && filteredFolders.length === 0 && (
            <Card className="p-12 text-center text-muted-foreground">
              <FolderOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>{q ? 'No folders match your search' : 'No safety folders to show'}</p>
            </Card>
          )}
          {filteredFolders.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Folders</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {filteredFolders.map((folder) => {
                  const isProtected = isProtectedFolder(folder);
                  return (
                    <Card
                      key={folder.id}
                      className="p-4 cursor-pointer hover:bg-muted/50 transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          onClick={() => openFolder(folder.id)} 
                          className="flex items-center gap-3 flex-1 min-w-0"
                        >
                          <Folder
                            className="h-8 w-8"
                            style={{ color: folder.color || '#3B82F6' }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground truncate">{folder.name}</p>
                            <p className="text-xs text-muted-foreground capitalize">
                              {folder.folder_type === 'safety_organization' ? 'Organization' : folder.folder_type === 'safety_branch' ? 'Branch' : folder.folder_type === 'root' ? 'Root' : 'Folder'}
                            </p>
                          </div>
                        </div>
                        {!isProtected && isAdmin && (
                          <EditRecordButton
                            label="Rename folder"
                            title="Rename Folder"
                            className="h-8 w-8"
                            fields={[{ key: 'name', label: 'Folder Name', required: true }]}
                            initial={{ name: folder.name }}
                            successMessage="Folder renamed"
                            onSave={v => handleRenameFolder(folder, String(v.name))}
                          />
                        )}
                        {!isProtected && isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete folder"
                            aria-label="Delete folder"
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
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* Documents Table */}
          {currentFolderId && (
            <Card className="overflow-hidden border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDocuments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12">
                        <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
                        <p className="text-muted-foreground">{q && documents.length > 0 ? 'Nothing matches your search' : 'No documents in this folder'}</p>
                        {isAdmin && !q && (
                          <Button 
                            variant="outline" 
                            className="mt-4"
                            onClick={() => setShowUploadDialog(true)}
                          >
                            <Upload className="h-4 w-4 mr-2" />
                            Upload Document
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredDocuments.map((doc) => (
                      <TableRow key={doc.id} className="hover:bg-accent/5 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-accent to-primary flex items-center justify-center">
                              <FileText className="w-5 h-5 text-white" />
                            </div>
                            <div>
                              <p className="font-medium text-primary">{doc.title}</p>
                              <p className="text-xs text-muted-foreground">{doc.file_name}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{(/\.(\w+)$/.exec(doc.file_name || '')?.[1] || doc.file_type?.split('/')[1] || 'file').toUpperCase()}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatFileSize(doc.file_size)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(doc.created_at), 'PPP')}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handlePreview(doc)} title="Preview" aria-label="Preview">
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDownload(doc)} title="Download" aria-label="Download">
                              <Download className="h-4 w-4" />
                            </Button>
                            {isAdmin && (
                              <EditRecordButton
                                label="Rename document"
                                title="Rename Document"
                                fields={[{ key: 'title', label: 'Document Title', required: true }]}
                                initial={{ title: doc.title }}
                                successMessage="Document renamed"
                                onSave={async v => {
                                  await updateRecord('documents', doc.id, { title: String(v.title).trim() });
                                  fetchFoldersAndDocuments();
                                }}
                              />
                            )}
                            {user?.role === 'super_admin' && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => {
                                  setDeleteDocId(doc.id);
                                  setDeleteDocPath(doc.file_path);
                                }}
                                title="Delete"
                                aria-label="Delete"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          )}
        </>
      )}

      {/* Create Folder Dialog */}
      <Dialog open={showCreateFolder} onOpenChange={setShowCreateFolder}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create a new folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="folderName">Folder name</Label>
              <Input
                id="folderName"
                placeholder="Enter folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Colour</Label>
              <div className="flex gap-2">
                {FOLDER_COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setNewFolderColor(color.value)}
                    className={`w-12 h-12 rounded-lg transition-all ${
                      newFolderColor === color.value
                        ? 'ring-2 ring-primary ring-offset-2'
                        : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: color.value }}
                    title={color.name}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowCreateFolder(false)}>Cancel</Button>
            <Button onClick={handleCreateFolder} disabled={busy}>{busy ? 'Creating...' : 'Create'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Safety Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Document Title</Label>
              <Input
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Enter document title"
              />
            </div>
            <div className="space-y-2">
              <Label>File</Label>
              <Input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setUploadFile(file);
                  if (file && !uploadTitle.trim()) setUploadTitle(file.name.replace(/\.[^.]+$/, ''));
                }}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowUploadDialog(false)}>Cancel</Button>
            <Button onClick={handleUpload} disabled={busy || !uploadFile || !uploadTitle.trim()}>{busy ? 'Uploading...' : 'Upload'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Document Confirmation (Big Box Popup with 90-Day Retrieval Guarantee) */}
      {(() => {
        const docToDelete = documents.find(d => d.id === deleteDocId);
        const folderOfDoc = breadcrumbs.find(f => f.id === (docToDelete?.folder_id || currentFolderId));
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
      <AlertDialog open={!!deleteFolderId} onOpenChange={() => setDeleteFolderId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Folder</AlertDialogTitle>
            <AlertDialogDescription>
              Only an empty folder can be deleted. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteFolder} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Document Preview Dialog */}
      <Dialog open={!!previewDoc} onOpenChange={() => { setPreviewDoc(null); setPreviewUrl(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="truncate">{previewDoc?.title}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-auto">
            {previewUrl && previewDoc && (
              <>
                {isImageFile(previewDoc) ? (
                  <img
                    src={previewUrl}
                    alt={previewDoc.title}
                    className="max-w-full h-auto mx-auto rounded-lg"
                  />
                ) : isPdfFile(previewDoc) ? (
                  <iframe
                    src={previewUrl}
                    title={previewDoc.title}
                    className="w-full h-[70vh] rounded-lg"
                  />
                ) : isVideoFile(previewDoc) ? (
                  <video
                    src={previewUrl}
                    controls
                    className="max-w-full h-auto mx-auto rounded-lg"
                  >
                    Your browser does not support the video tag.
                  </video>
                ) : (
                  <div className="text-center py-12">
                    <FileText className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground mb-4">Preview not available for this file type</p>
                    <Button onClick={() => handleDownload(previewDoc)}>
                      <Download className="h-4 w-4 mr-2" />
                      Download to View
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}