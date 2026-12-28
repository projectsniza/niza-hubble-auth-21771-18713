import { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Search, CheckCircle2, Clock, AlertTriangle, CheckCheck, Play, Paperclip, FileText, X, Download, Eye } from "lucide-react";
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import LoadError from '@/components/shared/LoadError';
import { isTaskDone, isTaskOverdue, safetyFiles, storageSafeName } from '@/lib/nizaSafe';
import { changeErrorMessage, updateRecord } from '@/lib/recordChanges';
import { loadPeopleNames } from '@/hooks/useSafetyPlaces';
import { fetchAllPages } from '@/lib/supabasePagination';

interface TaskAttachment {
  name: string;
  path: string;
  size: number;
  type: string;
}

interface SafetyTask {
  id: string;
  title: string;
  description: string | null;
  task_type: string | null;
  status: string | null;
  priority: string | null;
  due_date: string | null;
  completed_at: string | null;
  assigned_to: string | null;
  assigned_by: string | null;
  organization_id: string;
  branch_id: string;
  created_at: string | null;
  attachments?: any;
  completion_attachments?: any;
  branch?: { name: string } | null;
  assigner?: { name: string } | null;
  [key: string]: any;
}

export default function SafetyTasks() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<SafetyTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loadFailed, setLoadFailed] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState<SafetyTask | null>(null);
  const [completionFiles, setCompletionFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Debounce ref to prevent excessive refetches
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetchTasks();

    // Real-time subscription with debounce
    const channel = supabase
      .channel('safety-tasks-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'safety_tasks' },
        () => {
          // Several changes at once lead to one reload.
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(fetchTasks, 300);
        }
      )
      .subscribe();

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [user]);

  const fetchTasks = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      let query = supabase
        .from('safety_tasks')
        .select(`
          *,
          branch:branches(name)
        `)
        .order('created_at', { ascending: false });

      // Filter based on role
      if (user.role === 'employee') {
        // Employees see tasks assigned to them
        query = query.eq('assigned_to', user.id);
      } else if (user.role === 'manager') {
        // Managers see tasks assigned to them or tasks in their branch
        if (user.branchId) {
          query = query.or(`assigned_to.eq.${user.id},branch_id.eq.${user.branchId}`);
        } else {
          query = query.eq('assigned_to', user.id);
        }
      }

      const data = await fetchAllPages<any>((from, to) => query.order('id').range(from, to));

      const names = await loadPeopleNames(data.map(t => t.assigned_by));
      setTasks(data.map(task => ({ ...task, assigner: names[task.assigned_by] ? { name: names[task.assigned_by] } : null })));
      setLoadFailed(false);
    } catch (error) {
      console.error('Error fetching tasks:', error);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = ''; // so the same file can be chosen again after removing it
    setCompletionFiles(prev => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setCompletionFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleDownloadFile = async (attachment: TaskAttachment) => {
    try {
      const { data, error } = await supabase.storage.from('documents').download(attachment.path);
      if (error) throw error;
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = attachment.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast({ title: "Error", description: "Failed to download file", variant: "destructive" });
    }
  };

  const handleCompleteWithAttachment = async () => {
    if (!selectedTask || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const uploadedFiles: TaskAttachment[] = [];
      for (const file of completionFiles) {
        const fileName = `${Date.now()}-${storageSafeName(file.name)}`;
        const filePath = `safety-tasks/completion/${user?.id}/${fileName}`;
        const { error: uploadError } = await supabase.storage.from('documents').upload(filePath, file);
        if (uploadError) throw uploadError;
        uploadedFiles.push({ name: file.name, path: filePath, size: file.size, type: file.type });
      }

      await updateRecord('safety_tasks', selectedTask.id, {
        status: 'completed',
        completed_at: new Date().toISOString(),
        completion_attachments: uploadedFiles.length > 0 ? JSON.stringify(uploadedFiles) : null,
      });
      toast({ title: "Success", description: "Task completed successfully" });
      setShowCompleteDialog(false);
      setCompletionFiles([]);
      setSelectedTask(null);
      fetchTasks();
    } catch (error) {
      toast({ title: "Error", description: changeErrorMessage(error, 'Could not complete the task'), variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusUpdate = async (taskId: string, newStatus: string) => {
    if (newStatus === 'completed') {
      const task = tasks.find(t => t.id === taskId);
      setSelectedTask(task || null);
      setShowCompleteDialog(true);
      return;
    }
    
    try {
      await updateRecord('safety_tasks', taskId, { status: newStatus });
      toast({ title: "Success", description: "Task started" });
      fetchTasks();
    } catch (error: unknown) {
      const message = changeErrorMessage(error, 'Failed to update task');
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const pendingTasks = tasks.filter(t => t.status === 'assigned');
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress');
  const completedTasks = tasks.filter(isTaskDone);
  const overdueTasks = tasks.filter(t => isTaskOverdue(t));

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high': return <Badge className="bg-destructive text-destructive-foreground">High</Badge>;
      case 'medium': return <Badge className="bg-amber-500 text-white">Medium</Badge>;
      case 'low': return <Badge className="bg-green-500 text-white">Low</Badge>;
      default: return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return <Badge className="bg-green-500 text-white">Completed</Badge>;
      case 'in_progress': return <Badge className="bg-blue-500 text-white">In Progress</Badge>;
      case 'verified': return <Badge className="bg-green-600 text-white">Verified</Badge>;
      case 'assigned': return <Badge className="bg-amber-500 text-white">Pending</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground mb-2">Safety Tasks</h1>
        <p className="text-muted-foreground">View and manage your assigned safety tasks</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <Clock className="h-5 w-5 text-amber-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Pending</p>
              <p className="text-2xl font-bold">{pendingTasks.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10">
              <Play className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">In Progress</p>
              <p className="text-2xl font-bold">{inProgressTasks.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Overdue</p>
              <p className="text-2xl font-bold">{overdueTasks.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/10">
              <CheckCheck className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Completed</p>
              <p className="text-2xl font-bold">{completedTasks.length}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <Label className="text-sm font-semibold mb-2 block">Search</Label>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
        <div>
          <Label className="text-sm font-semibold mb-2 block">Status</Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="assigned">Pending</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loadFailed ? (
        <Card><LoadError what="the safety tasks" onRetry={fetchTasks} /></Card>
      ) : isLoading && tasks.length === 0 ? (
        <div className="flex items-center justify-center h-40">
          <NizaLoaderInline />
        </div>
      ) : filteredTasks.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-foreground mb-2">No tasks found</h3>
              <p className="text-muted-foreground">{tasks.length > 0 ? 'Nothing matches your search or filter' : 'No safety tasks assigned to you'}</p>
            </div>
          </div>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Assigned By</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTasks.map((task) => (
                <TableRow key={task.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{task.title}</p>
                      {task.description && (
                        <p className="text-sm text-muted-foreground whitespace-pre-line">{task.description}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="capitalize">{task.task_type ? ({ general: 'General', risk_assessment: 'Risk Assessment', coshh_followup: 'COSHH Follow-up', hazard_corrective: 'Hazard Corrective', accident_investigation: 'Incident Investigation', near_miss_prevention: 'Near-miss Prevention', method_statement_review: 'Method Statement Review' } as Record<string, string>)[task.task_type] || task.task_type.replace(/_/g, ' ') : 'General'}</TableCell>
                  <TableCell>{getPriorityBadge(task.priority || 'medium')}</TableCell>
                  <TableCell>
                    {task.due_date ? (
                      <span className={cn(
                        isTaskOverdue(task) && 'text-destructive font-medium'
                      )}>
                        {format(new Date(task.due_date), 'dd/MM/yyyy')}
                      </span>
                    ) : '-'}
                  </TableCell>
                  <TableCell>{getStatusBadge(task.status || 'assigned')}</TableCell>
                  <TableCell>{task.assigner?.name || 'Admin'}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" title="View" aria-label="View" onClick={() => { setSelectedTask(task); setShowViewDialog(true); }}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    {task.status === 'assigned' && (
                      <Button 
                        size="sm" 
                        onClick={() => handleStatusUpdate(task.id, 'in_progress')}
                        className="gap-1"
                      >
                        <Play className="h-3 w-3" />
                        Start
                      </Button>
                    )}
                    {task.status === 'in_progress' && (
                      <Button 
                        size="sm" 
                        onClick={() => handleStatusUpdate(task.id, 'completed')}
                        className="gap-1 bg-green-600 hover:bg-green-700"
                      >
                        <CheckCheck className="h-3 w-3" />
                        Complete
                      </Button>
                    )}
                    {isTaskDone(task) && (
                      <span className="text-sm text-muted-foreground">
                        {task.completed_at ? format(new Date(task.completed_at), 'dd/MM/yyyy') : 'Done'}
                      </span>
                    )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* View Task Dialog */}
      <Dialog open={showViewDialog} onOpenChange={(open) => { setShowViewDialog(open); if (!open) setSelectedTask(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedTask?.title || 'Task'}</DialogTitle>
            <DialogDescription>
              {selectedTask?.due_date ? `Due ${format(new Date(selectedTask.due_date), 'dd/MM/yyyy')}` : 'No due date'}
              {selectedTask?.branch?.name ? `, ${selectedTask.branch.name}` : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedTask && (
            <div className="space-y-4">
              <p className="text-sm whitespace-pre-wrap break-words">{selectedTask.description || 'No description'}</p>
              {[
                { label: 'Reference Documents', files: safetyFiles(selectedTask.attachments) as TaskAttachment[] },
                { label: 'Completion Evidence', files: safetyFiles(selectedTask.completion_attachments) as TaskAttachment[] },
              ].filter(group => group.files.length > 0).map(group => (
                <div key={group.label}>
                  <Label className="text-xs text-muted-foreground">{group.label}</Label>
                  <div className="space-y-1 mt-1">
                    {group.files.map(att => (
                      <div key={att.path} className="flex items-center justify-between bg-muted p-2 rounded text-sm">
                        <div className="flex items-center gap-2 min-w-0"><FileText className="h-3 w-3 flex-shrink-0" /><span className="truncate">{att.name}</span></div>
                        <Button variant="ghost" size="sm" title="Download" aria-label="Download" onClick={() => handleDownloadFile(att)}><Download className="h-3 w-3" /></Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Complete Task Dialog */}
      <Dialog open={showCompleteDialog} onOpenChange={(open) => { setShowCompleteDialog(open); if (!open) { setCompletionFiles([]); setSelectedTask(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Task</DialogTitle>
            <DialogDescription>Attach evidence files before marking as complete (optional)</DialogDescription>
          </DialogHeader>
          {selectedTask && (
            <div className="space-y-4 py-4">
              <div>
                <p className="font-medium">{selectedTask.title}</p>
                {selectedTask.description && <p className="text-sm text-muted-foreground">{selectedTask.description}</p>}
              </div>

              {/* Show task attachments from admin */}
              {(() => {
                const attachments = safetyFiles(selectedTask.attachments) as TaskAttachment[];
                return Array.isArray(attachments) && attachments.length > 0 ? (
                  <div>
                    <Label className="text-xs text-muted-foreground">Reference Documents</Label>
                    <div className="space-y-1 mt-1">
                      {attachments.map((att: TaskAttachment, idx: number) => (
                        <div key={idx} className="flex items-center justify-between bg-muted p-2 rounded text-sm">
                          <div className="flex items-center gap-2"><FileText className="h-3 w-3" />{att.name}</div>
                          <Button variant="ghost" size="sm" onClick={() => handleDownloadFile(att)}><Download className="h-3 w-3" /></Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}

              <div className="space-y-2">
                <Label>Upload Evidence (optional)</Label>
                <div className="flex items-center gap-4">
                  <label htmlFor="completion-files" className="cursor-pointer">
                    <div className="flex items-center gap-2 px-4 py-2 border border-border rounded-md hover:bg-muted transition-colors">
                      <Paperclip className="h-4 w-4" /><span className="text-sm">Choose Files</span>
                    </div>
                    <input id="completion-files" type="file" multiple accept="*/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                  {completionFiles.length > 0 && <span className="text-sm text-muted-foreground">{completionFiles.length} file(s)</span>}
                </div>
                {completionFiles.length > 0 && (
                  <div className="space-y-1">
                    {completionFiles.map((file, idx) => (
                      <div key={idx} className="text-sm flex items-center justify-between bg-muted p-2 rounded">
                        <div className="flex items-center gap-2"><FileText className="h-3 w-3" />{file.name}</div>
                        <Button variant="ghost" size="sm" onClick={() => removeFile(idx)}><X className="h-3 w-3" /></Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowCompleteDialog(false)}>Cancel</Button>
                <Button onClick={handleCompleteWithAttachment} disabled={isSubmitting} className="bg-green-600 hover:bg-green-700">
                  {isSubmitting ? 'Completing...' : 'Mark Complete'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}