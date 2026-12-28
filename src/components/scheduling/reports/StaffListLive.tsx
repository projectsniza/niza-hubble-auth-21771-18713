import React, { useEffect, useState, useCallback, useRef } from 'react';
import LoadError from '@/components/shared/LoadError';
import ConfirmDeleteButton from '@/components/shared/ConfirmDeleteButton';
import EditRecordButton from '@/components/shared/EditRecordButton';
import { updateRecord } from '@/lib/recordChanges';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Users, RefreshCw, UserMinus } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { chunkValues, fetchAllPages } from '@/lib/supabasePagination';

interface ActiveStaff {
  user_id: string;
  branch_id: string;
  clock_in_time: string;
  name: string;
  branch: string;
}

interface BranchGroup {
  branch_id: string;
  branch: string;
  staff: ActiveStaff[];
}

const STATUS_LABELS: Record<string, string> = {
  onboarding: 'Onboarding', on_leave: 'On Leave', awaiting_approval: 'Awaiting Approval', awaiting_signature: 'Awaiting Signature',
};

// Someone who forgot to clock out days ago must not look like they came in this morning
const since = (time: string) => {
  const d = new Date(time);
  return format(d, d.toDateString() === new Date().toDateString() ? 'HH:mm' : 'dd MMM, HH:mm');
};

export function StaffListLive() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<BranchGroup[]>([]);
  const [separated, setSeparated] = useState<Record<string, { id: string; left_on: string; reason: string | null }>>({});
  const [loading, setLoading] = useState(true);
  const [allEmployees, setAllEmployees] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [markDialog, setMarkDialog] = useState<{ open: boolean; emp?: any }>({ open: false });
  const [reason, setReason] = useState('');
  const [marking, setMarking] = useState(false);

  const isPrivileged = user?.role === 'super_admin' || user?.role === 'hr';
  const branchIdsKey = (user?.branchIds || []).join(',');

  const [failed, setFailed] = useState(false);
  const loadSeq = useRef(0);

  /** `quiet` = the 30 second refresh: the list stays on screen while it loads, and stays as it is if that fails. */
  const load = useCallback(async (quiet = false) => {
    const seq = ++loadSeq.current;
    // HR / custom roles limited to some branches see only those (the same as Weekly Timesheets)
    const scope = branchIdsKey ? branchIdsKey.split(',') : [];
    if (!quiet) { setLoading(true); setFailed(false); }
    try {
      // Currently clocked-in
      const cis = await fetchAllPages<any>((from, to) => {
        let query = supabase
          .from('clock_ins')
          .select('user_id, branch_id, clock_in_time, branch:branches(name)')
          .is('clock_out_time', null)
          .order('id');
        if (user?.role === 'manager' && user?.branchId) query = query.eq('branch_id', user.branchId);
        else if (scope.length) query = query.in('branch_id', scope);
        return query.range(from, to);
      });

      // Resolve names from profiles
      const userIds = Array.from(new Set((cis || []).map(c => c.user_id)));
      const profilesByUser: Record<string, string> = {};
      if (userIds.length) {
        for (const ids of chunkValues(userIds)) {
          const profs = await fetchAllPages<any>((from, to) => supabase
            .from('profiles')
            .select('id, name, email')
            .in('id', ids)
            .order('id')
            .range(from, to));
          profs.forEach((p: any) => { profilesByUser[p.id] = p.name || p.email; });
        }
      }

      const byBranch: Record<string, BranchGroup> = {};
      (cis || []).forEach((c: any) => {
        const bid = c.branch_id || 'unassigned';
        if (!byBranch[bid]) {
          byBranch[bid] = { branch_id: bid, branch: c.branch?.name || 'Unassigned', staff: [] };
        }
        byBranch[bid].staff.push({
          user_id: c.user_id,
          branch_id: bid,
          clock_in_time: c.clock_in_time,
          name: profilesByUser[c.user_id] || 'Unknown user',
          branch: c.branch?.name || 'Unassigned',
        });
      });

      // All employees + separations
      const emps = await fetchAllPages<any>((from, to) => {
        let query = supabase
          .from('employees')
          .select('id, first_name, last_name, branch_id, branch:branches(name), organization_id, status')
          .in('status', ['active', 'onboarding', 'on_leave', 'awaiting_approval', 'awaiting_signature'])
          .order('id');
        if (user?.role === 'manager' && user?.branchId) query = query.eq('branch_id', user.branchId);
        else if (scope.length) query = query.in('branch_id', scope);
        return query.range(from, to);
      });
      const seps = await fetchAllPages<any>((from, to) => supabase
        .from('employee_separations')
        .select('id, employee_id, left_on, reason')
        .order('id')
        .range(from, to));
      const sepMap: Record<string, { id: string; left_on: string; reason: string | null }> = {};
      seps.forEach((s: any) => { sepMap[s.employee_id] = { id: s.id, left_on: s.left_on, reason: s.reason }; });

      // People who left are inactive, so the list above does not have them: add them for Edit and Undo.
      const listed = new Set(emps.map((e: any) => e.id));
      for (const ids of chunkValues(Object.keys(sepMap).filter(id => !listed.has(id)))) {
        let query = supabase
          .from('employees')
          .select('id, first_name, last_name, branch_id, branch:branches(name), organization_id, status')
          .in('id', ids)
          .eq('status', 'inactive');
        if (user?.role === 'manager' && user?.branchId) query = query.eq('branch_id', user.branchId);
        else if (scope.length) query = query.in('branch_id', scope);
        const { data: left, error } = await query;
        if (error) throw error;
        emps.push(...(left || []));
      }
      if (seq !== loadSeq.current) return;
      setGroups(Object.values(byBranch).sort((a, b) => a.branch.localeCompare(b.branch)));
      setSeparated(sepMap);
      setAllEmployees(emps);
      setFailed(false);
    } catch (error) {
      console.error('Staff list could not be loaded:', error);
      if (!quiet && seq === loadSeq.current) setFailed(true);
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [user?.role, user?.branchId, branchIdsKey]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(true); }, 30000);
    return () => clearInterval(t);
  }, [load]);

  const markAsLeft = async () => {
    if (!markDialog.emp) return;
    const emp = markDialog.emp;
    setMarking(true);
    // Records the leaving date, makes the employee inactive and blocks their login, all or nothing.
    const { data, error } = await (supabase.rpc as any)('mark_employee_left', { p_employee_id: emp.id, p_reason: reason.trim() || null });
    setMarking(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${emp.first_name} ${emp.last_name} marked as left${data?.login_blocked ? ' and can no longer sign in' : ''}`);
    setMarkDialog({ open: false });
    setReason('');
    load();
  };

  const filteredEmps = allEmployees.filter(e => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${e.first_name} ${e.last_name}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Live in-store */}
      <Card className="shadow-sm">
        <CardHeader className="py-3 px-4 border-b bg-gradient-to-r from-emerald-500/5 to-transparent">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-600" />
              Live Staff in Store
              <Badge variant="outline" className="text-[10px]">auto-refresh 30s</Badge>
            </CardTitle>
            <Button size="sm" variant="outline" onClick={() => load()}>
              <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          {failed && !loading ? (
            <LoadError what="the staff list" onRetry={() => load()} />
          ) : loading ? (
            <div className="flex items-center justify-center h-24"><NizaLoaderInline /></div>
          ) : groups.length === 0 ? (
            <p className="text-center text-muted-foreground text-sm py-6">No staff currently clocked in</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map(g => (
                <Card key={g.branch_id} className="border">
                  <CardHeader className="py-2 px-3 border-b">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{g.branch}</span>
                      <Badge>{g.staff.length} inside</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-3 space-y-1">
                    {g.staff.map(s => (
                      <div key={s.user_id} className="flex items-center justify-between text-xs">
                        <span>{s.name}</span>
                        <span className="text-muted-foreground">since {since(s.clock_in_time)}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Roster + separations */}
      <Card className="shadow-sm">
        <CardHeader className="py-3 px-4 border-b">
          <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
            <CardTitle className="text-sm font-semibold">Staff Roster & Separations</CardTitle>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="h-8 max-w-xs text-xs" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table className="text-xs">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!loading && filteredEmps.length === 0 && (
                <TableRow><TableCell colSpan={4} className="py-6 text-center text-muted-foreground">{failed ? 'The staff list could not be loaded.' : search.trim() ? 'Nobody matches this search' : 'No staff to show'}</TableCell></TableRow>
              )}
              {filteredEmps.map(e => {
                const sep = separated[e.id];
                return (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.first_name} {e.last_name}</TableCell>
                    <TableCell>{e.branch?.name || '—'}</TableCell>
                    <TableCell>
                      {sep ? (
                        <Badge variant="destructive" className="text-[10px]">
                          LEFT — {format(new Date(sep.left_on), 'dd MMM yyyy')}
                          {sep.reason ? ` · ${sep.reason}` : ''}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-emerald-50 border-emerald-300 text-emerald-800 text-[10px]">{STATUS_LABELS[e.status] || 'Active'}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!sep && (
                        <Button size="sm" variant="outline" onClick={() => { setReason(''); setMarkDialog({ open: true, emp: e }); }}>
                          <UserMinus className="h-3.5 w-3.5 mr-1" /> Mark as Left
                        </Button>
                      )}
                      {sep && isPrivileged && (
                        <div className="flex items-center justify-end gap-1">
                          {e.status !== 'inactive' && (
                            <Button
                              size="sm"
                              variant="outline"
                              title="Marked as left, but still active and able to sign in"
                              onClick={() => { setReason(sep.reason || ''); setMarkDialog({ open: true, emp: e }); }}
                            >
                              Deactivate &amp; block login
                            </Button>
                          )}
                          <EditRecordButton
                            label="Edit leaving details"
                            title={`${e.first_name} ${e.last_name}: leaving details`}
                            fields={[
                              { key: 'left_on', label: 'Left On', type: 'date', required: true },
                              { key: 'reason', label: 'Reason', type: 'textarea' },
                            ]}
                            initial={{ left_on: sep.left_on, reason: sep.reason || '' }}
                            successMessage="Leaving details updated"
                            onSave={async v => {
                              await updateRecord('employee_separations', sep.id, {
                                left_on: v.left_on,
                                reason: String(v.reason).trim() || null,
                              });
                              load();
                            }}
                          />
                          <ConfirmDeleteButton
                            variant="outline"
                            size="sm"
                            label="Undo mark as left"
                            title={`Undo "left" for ${e.first_name} ${e.last_name}?`}
                            description="The leaving record is removed. If they were deactivated and blocked from signing in when marked as left, that is undone too."
                            confirmText="Undo"
                            successMessage="Marked as active again"
                            onConfirm={async () => {
                              const { error } = await (supabase.rpc as any)('undo_employee_left', { p_separation_id: sep.id });
                              if (error) throw error;
                              load();
                            }}
                          >
                            Undo
                          </ConfirmDeleteButton>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={markDialog.open} onOpenChange={(o) => !o && setMarkDialog({ open: false })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark staff as Left the Job</DialogTitle>
          </DialogHeader>
          {markDialog.emp && (
            <div className="space-y-3 py-2">
              <p className="text-sm">{markDialog.emp.first_name} {markDialog.emp.last_name} — {markDialog.emp.branch?.name}</p>
              <p className="text-xs text-muted-foreground">
                They become inactive and can no longer sign in. Enter their last hours first: past timesheets keep
                everything recorded and stay in the reports for the months they worked, but no new timesheets can be started for them.
              </p>
              <div>
                <Label className="text-xs">Reason (optional)</Label>
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="mt-1" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkDialog({ open: false })}>Cancel</Button>
            <Button variant="destructive" onClick={markAsLeft} disabled={marking}>{marking ? 'Saving...' : 'Mark as Left'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
