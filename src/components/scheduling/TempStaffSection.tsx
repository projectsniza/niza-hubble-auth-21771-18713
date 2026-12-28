import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import LoadError from '@/components/shared/LoadError';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, UserPlus, Trash2, X, Lock, Calendar, Building2, Edit2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { snapToHalfHour, isHalfHourAligned, HALF_HOUR_TIME_STEP } from '@/lib/timeSnap';
import { fetchAllPages, fetchInBatches } from '@/lib/supabasePagination';
import { matchesNameSearch } from '@/lib/nameSearch';

interface TempEmployee {
  id: string;
  first_name: string;
  last_name: string;
  role: string | null;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  branch_id: string;
  organization_id: string;
  source_branch_id: string | null;
  source_name: string | null;
  source_branch?: { name: string } | null;
  branch?: { name: string } | null;
}

interface TempEntry {
  id?: string;
  temporary_employee_id: string;
  branch_id: string;
  week_start_date: string;
  entry_date: string;
  day_of_week: string;
  shift_start_time: string | null;
  shift_end_time: string | null;
  actual_hours: number;
}

interface BranchOption {
  id: string;
  name: string;
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAYS_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

interface Props {
  branchId: string | null;
  organizationId: string | null;
  weekStart: Date;
  weekDays: Date[];
  isLocked: boolean;
  isDateInPayroll: (d: Date) => boolean;
  searchQuery?: string;
  /** Temporary staff or their hours were changed here */
  onChanged?: () => void;
  /** With no branch picked: the branches in view (empty = every branch this login can see) */
  branchIds?: string[];
  /** Whether the payroll month is locked for one branch (used when several branches are listed) */
  isBranchLocked?: (branchId: string) => boolean;
}

export function TempStaffSection({ branchId, organizationId, weekStart, weekDays, isLocked, isDateInPayroll, searchQuery = '', onChanged, branchIds, isBranchLocked }: Props) {
  const { user } = useAuth();
  const [temps, setTemps] = useState<TempEmployee[]>([]);
  const [entries, setEntries] = useState<TempEntry[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const loadSeq = useRef(0);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newTemp, setNewTemp] = useState({
    first_name: '',
    last_name: '',
    role: '',
    start_date: format(weekStart, 'yyyy-MM-dd'),
    end_date: '',
    source_branch_id: '' as string, // '' | branchId | '__OTHER__'
    source_name: '',
  });
  const [editingCell, setEditingCell] = useState<Record<string, { start: string; end: string }>>({});

  const weekStartStr = format(weekStart, 'yyyy-MM-dd');
  const weekEndStr = format(weekDays[weekDays.length - 1], 'yyyy-MM-dd');

  // An open box belongs to the week it was opened in: left open, it would be saved on the same weekday of the next week
  useEffect(() => { setEditingCell({}); }, [weekStartStr, branchId]);

  const branchIdsKey = (branchIds || []).join(',');
  const loadWeek = useCallback(async () => {
    const seq = ++loadSeq.current; // a slow answer for another week or branch must not replace this one
    const isCurrent = () => seq === loadSeq.current;
    const inView = branchIdsKey ? branchIdsKey.split(',') : [];

    const tempsData = await fetchAllPages<TempEmployee>((from, to) => {
      let query = supabase
        .from('temporary_employees')
        .select('*, source_branch:branches!temporary_employees_source_branch_id_fkey(name), branch:branches!temporary_employees_branch_id_fkey(name)')
        .lte('start_date', weekEndStr)
        .or(`end_date.is.null,end_date.gte.${weekStartStr}`);
      // One branch, or (All Company / organisation view) every branch in view
      if (branchId) query = query.eq('branch_id', branchId);
      else if (inView.length > 0) query = query.in('branch_id', inView);
      return query.order('id').range(from, to);
    });

    const list = tempsData;

    if (list.length > 0) {
      const entriesData = await fetchInBatches(list.map(t => t.id), ids => fetchAllPages<TempEntry>((from, to) => supabase
        .from('temporary_timesheet_entries')
        .select('*')
        .in('temporary_employee_id', ids)
        .eq('week_start_date', weekStartStr)
        .order('id')
        .range(from, to)));
      if (!isCurrent()) return;
      const bestByEmpDate = new Map<string, TempEntry>();
      entriesData.forEach(entry => {
        const key = `${entry.temporary_employee_id}|${entry.entry_date}`;
        const existing = bestByEmpDate.get(key);
        if (!existing || (Number(entry.actual_hours) || 0) > (Number(existing.actual_hours) || 0)) {
          bestByEmpDate.set(key, entry);
        }
      });
      setTemps(list);
      setEntries(Array.from(bestByEmpDate.values()));
    } else if (isCurrent()) {
      setTemps([]);
      setEntries([]);
    }
    if (isCurrent()) setLoadState('ready');
  }, [branchId, branchIdsKey, weekStartStr, weekEndStr]);

  const refresh = useCallback(() => {
    const started = loadSeq.current + 1;
    return loadWeek().catch(error => {
      console.error('Temporary staff could not be loaded:', error);
      if (started === loadSeq.current) setLoadState('failed');
    });
  }, [loadWeek]);

  // After a change made here
  const fetchData = () => { void refresh(); onChanged?.(); };

  // Fetch branches for the source-branch dropdown
  const fetchBranches = useCallback(async () => {
    const data = await fetchAllPages<BranchOption>((from, to) => {
      let query = supabase.from('branches').select('id, name').order('name');
      if (organizationId) query = query.eq('organization_id', organizationId);
      return query.order('id').range(from, to);
    }).catch(error => {
      console.error('Branches could not be loaded:', error);
      toast.error('The branch list could not be loaded. Close this window and open it again.');
      return null;
    });
    if (data) setBranches(data);
  }, [organizationId]);

  useEffect(() => { setLoadState('loading'); void refresh(); }, [refresh]);
  useEffect(() => {
    if (showAdd) {
      fetchBranches();
      // Reset start_date to the currently viewed week so the temp is in-range
      // for the week the user is editing (not the week at initial mount).
      setNewTemp(prev => ({ ...prev, start_date: format(weekStart, 'yyyy-MM-dd') }));
    }
  }, [showAdd, fetchBranches, weekStart]);

  const branchNameById = useMemo(() => {
    const m: Record<string, string> = {};
    branches.forEach(b => { m[b.id] = b.name; });
    return m;
  }, [branches]);

  /** Shifts recorded outside the given dates. Those days stop counting in the totals, so the dates may not cut them off. */
  const shiftsOutside = async (tempId: string, start: string, end: string | null) => {
    const outside = [`entry_date.lt.${start}`, ...(end ? [`entry_date.gt.${end}`] : [])].join(',');
    const { data, error } = await supabase
      .from('temporary_timesheet_entries')
      .select('entry_date, actual_hours')
      .eq('temporary_employee_id', tempId)
      .gt('actual_hours', 0)
      .or(outside)
      .order('entry_date')
      .limit(50);
    if (error) throw error;
    return (data || []).map(e => format(parseISO(e.entry_date), 'dd MMM yyyy'));
  };
  const cutsOff = (name: string, dates: string[]) =>
    `${name} has hours recorded on ${dates.slice(0, 3).join(', ')}${dates.length > 3 ? ` and ${dates.length - 3} more` : ''}, outside these dates. They would drop out of the totals. Clear those shifts first, or choose dates that cover them.`;

  const [busy, setBusy] = useState(false);
  const once = (action: () => Promise<void>) => async () => {
    if (busy) return;
    setBusy(true);
    try { await action(); } finally { setBusy(false); }
  };

  const handleAddTemp = async () => {
    if (!newTemp.first_name.trim() || !branchId || !organizationId) {
      toast.error('First name, branch and organization are required');
      return;
    }
    if (!newTemp.start_date) { toast.error('Choose a start date'); return; }
    if (newTemp.end_date && newTemp.end_date < newTemp.start_date) { toast.error('The end date is before the start date'); return; }
    const isOther = newTemp.source_branch_id === '__OTHER__';
    const sourceBranchId = isOther || !newTemp.source_branch_id ? null : newTemp.source_branch_id;
    const sourceName = isOther ? newTemp.source_name.trim() || null : null;

    if (isOther && !sourceName) {
      toast.error('Please enter the source name for "Other"');
      return;
    }

    const firstName = newTemp.first_name.trim();
    const lastName = newTemp.last_name.trim();
    const { data: possibleDuplicates, error: duplicateCheckError } = await supabase
      .from('temporary_employees')
      .select('id, first_name, last_name, start_date, end_date')
      .eq('branch_id', branchId)
      .ilike('first_name', firstName)
      .ilike('last_name', lastName || '')
      .lte('start_date', newTemp.end_date || '9999-12-31')
      .or(`end_date.is.null,end_date.gte.${newTemp.start_date}`)
      .limit(1);
    if (duplicateCheckError) { toast.error(`Could not check for duplicates: ${duplicateCheckError.message}`); return; }
    if (possibleDuplicates?.length) {
      toast.error(`${firstName} ${lastName}`.trim() + ' already has an overlapping temporary engagement at this branch');
      return;
    }

    const { error } = await supabase.from('temporary_employees').insert({
      first_name: firstName,
      last_name: lastName,
      role: newTemp.role.trim() || null,
      start_date: newTemp.start_date,
      end_date: newTemp.end_date || null,
      branch_id: branchId,
      organization_id: organizationId,
      source_branch_id: sourceBranchId,
      source_name: sourceName,
      created_by: user?.id,
    });
    if (error) { toast.error(error.message); return; }
    toast.success('Temporary employee added');
    setShowAdd(false);
    setNewTemp({
      first_name: '', last_name: '', role: '',
      start_date: format(weekStart, 'yyyy-MM-dd'), end_date: '',
      source_branch_id: '', source_name: '',
    });
    fetchData();
  };

  const endTemp = async (temp: TempEmployee) => {
    const today = format(new Date(), 'yyyy-MM-dd');
    if (temp.end_date && temp.end_date <= today) { toast.info(`${temp.first_name} already finished on ${format(parseISO(temp.end_date), 'dd MMM yyyy')}. Use Edit to change the date.`); return; }
    if (temp.start_date > today) { toast.error(`${temp.first_name} has not started yet. Use Edit to change the dates, or the bin to remove them.`); return; }
    try {
      const later = await shiftsOutside(temp.id, temp.start_date, today);
      if (later.length) { toast.error(cutsOff(temp.first_name, later), { duration: 10000 }); return; }
      await updateRecord('temporary_employees', temp.id, { end_date: today, is_active: false });
    } catch (error) { toast.error(changeErrorMessage(error, 'Could not end the engagement')); return; }
    toast.success(`Ended ${temp.first_name}'s temp engagement`);
    fetchData();
  };

  // Edit
  const [editingTemp, setEditingTemp] = useState<TempEmployee | null>(null);
  const [editForm, setEditForm] = useState({
    first_name: '', last_name: '', role: '',
    start_date: '', end_date: '',
    source_branch_id: '', source_name: '',
  });

  const openEditTemp = (t: TempEmployee) => {
    setEditingTemp(t);
    setEditForm({
      first_name: t.first_name || '',
      last_name: t.last_name || '',
      role: t.role || '',
      start_date: t.start_date,
      end_date: t.end_date || '',
      source_branch_id: t.source_branch_id || (t.source_name ? '__OTHER__' : ''),
      source_name: t.source_name || '',
    });
    fetchBranches();
  };

  const saveEditTemp = async () => {
    if (!editingTemp) return;
    if (!editForm.first_name.trim()) { toast.error('First name is required'); return; }
    if (!editForm.start_date) { toast.error('Choose a start date'); return; }
    if (editForm.end_date && editForm.end_date < editForm.start_date) { toast.error('The end date is before the start date'); return; }
    const isOther = editForm.source_branch_id === '__OTHER__';
    const sourceBranchId = isOther || !editForm.source_branch_id ? null : editForm.source_branch_id;
    const sourceName = isOther ? (editForm.source_name.trim() || null) : null;
    if (isOther && !sourceName) { toast.error('Please enter the source name for "Other"'); return; }

    const datesChanged = editForm.start_date !== editingTemp.start_date || editForm.end_date !== (editingTemp.end_date || '');
    try {
      if (datesChanged) {
        const outside = await shiftsOutside(editingTemp.id, editForm.start_date, editForm.end_date || null);
        if (outside.length) { toast.error(cutsOff(editingTemp.first_name, outside), { duration: 10000 }); return; }
      }
      await updateRecord('temporary_employees', editingTemp.id, {
        ...(datesChanged ? { is_active: !editForm.end_date || editForm.end_date >= format(new Date(), 'yyyy-MM-dd') } : {}),
        first_name: editForm.first_name.trim(),
        last_name: editForm.last_name.trim(),
        role: editForm.role.trim() || null,
        start_date: editForm.start_date,
        end_date: editForm.end_date || null,
        source_branch_id: sourceBranchId,
        source_name: sourceName,
      });
    } catch (error) { toast.error(changeErrorMessage(error, 'Could not save the changes')); return; }
    toast.success('Temporary employee updated');
    setEditingTemp(null);
    fetchData();
  };

  // Archive (preserve history). Historical shift/timing data must NEVER be
  // removed when a temp employee is "deleted" — Super Admin can soft-archive
  // instead so monthly/weekly timesheet history remains intact.
  // Someone added by mistake, with no hours at all, is removed completely.
  const deleteTemp = async (temp: TempEmployee) => {
    const today = format(new Date(), 'yyyy-MM-dd');
    try {
      const { data: worked, error } = await supabase
        .from('temporary_timesheet_entries')
        .select('id')
        .eq('temporary_employee_id', temp.id)
        .or('actual_hours.gt.0,shift_start_time.not.is.null,shift_end_time.not.is.null')
        .limit(1);
      if (error) throw error;
      if (!worked || worked.length === 0) {
        await deleteRecord('temporary_employees', temp.id);
        toast.success(`${temp.first_name} removed. They had no hours recorded.`);
        fetchData();
        return;
      }
      // Never later than the date they already finished on, or they would come back into the weeks since
      const end = temp.end_date && temp.end_date < today ? temp.end_date : today;
      const later = await shiftsOutside(temp.id, temp.start_date, end);
      if (later.length) { toast.error(cutsOff(temp.first_name, later), { duration: 10000 }); return; }
      await updateRecord('temporary_employees', temp.id, { is_active: false, end_date: end });
    } catch (error) { toast.error(`Could not remove: ${changeErrorMessage(error, 'not allowed')}`); return; }
    toast.success(`${temp.first_name} marked as finished. Their recorded hours are kept.`);
    fetchData();
  };

  const lockedFor = (temp: TempEmployee) => isLocked || !!isBranchLocked?.(temp.branch_id);

  const computeHours = (start: string | null, end: string | null) => {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let mins = (eh * 60 + em) - (sh * 60 + sm);
    if (mins < 0) mins += 24 * 60;
    return Math.round(mins / 60 * 100) / 100;
  };

  const saveCell = async (temp: TempEmployee, day: Date, dayOfWeek: string, key: string, opts?: { clear?: boolean }) => {
    if (lockedFor(temp)) { toast.error('This payroll period is locked — unlock it in Lock Status before editing.'); return; }
    const edit = editingCell[key];
    const dateStr = format(day, 'yyyy-MM-dd');
    const inRange = dateStr >= temp.start_date && (!temp.end_date || dateStr <= temp.end_date);
    if (!inRange) {
      toast.error(`${temp.first_name}'s engagement does not cover ${format(day, 'dd MMM yyyy')}. Edit their start/end date first.`);
      return;
    }
    const existing = entries.find(e => e.temporary_employee_id === temp.id && e.entry_date === dateStr);
    if (!edit && !opts?.clear) return;

    // Both boxes are filled with the saved times when opened, so an empty box means the time was removed
    const startTime: string | null = opts?.clear ? null : (edit?.start || null);
    const endTime: string | null = opts?.clear ? null : (edit?.end || null);
    const hhmm = (time: string | null | undefined) => String(time || '').slice(0, 5);
    if (!opts?.clear && hhmm(startTime) === hhmm(existing?.shift_start_time) && hhmm(endTime) === hhmm(existing?.shift_end_time)) {
      // Opened and left without a change: nothing to save
      setEditingCell(prev => { const c = { ...prev }; delete c[key]; return c; });
      return;
    }
    const hours = computeHours(startTime, endTime);

    if (existing?.id) {
      const { data: saved, error } = await supabase.from('temporary_timesheet_entries').update({
        shift_start_time: startTime, shift_end_time: endTime, actual_hours: hours,
      }).eq('id', existing.id).select('id');
      if (error) { toast.error(`Save failed: ${error.message}`); return; }
      // A refused change comes back as no rows, not as an error
      if (!saved || saved.length === 0) {
        setEditingCell(prev => { const c = { ...prev }; delete c[key]; return c; });
        toast.error('Not saved: this payroll month is locked for this branch, or you do not have permission to change it.');
        return;
      }
    } else {
      const { error } = await supabase.from('temporary_timesheet_entries').insert({
        temporary_employee_id: temp.id,
        branch_id: temp.branch_id,
        week_start_date: weekStartStr,
        entry_date: dateStr,
        day_of_week: dayOfWeek,
        shift_start_time: startTime,
        shift_end_time: endTime,
        actual_hours: hours,
      });
      if (error) { toast.error(`Save failed: ${error.message}`); return; }
    }
    setEditingCell(prev => { const c = { ...prev }; delete c[key]; return c; });
    fetchData();
  };


  const formatTime = (t: string | null) => {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    return `${h % 12 || 12}:${m.toString().padStart(2, '0')} ${period}`;
  };

  const sourceLabel = (t: TempEmployee) => {
    if (t.source_branch?.name) return `from ${t.source_branch.name}`;
    if (t.source_branch_id && branchNameById[t.source_branch_id]) return `from ${branchNameById[t.source_branch_id]}`;
    if (t.source_name) return `from ${t.source_name}`;
    return null;
  };

  const isEntryInPayroll = useCallback((e: TempEntry, temp?: TempEmployee) => {
    if (!e.entry_date) return false;
    const [y, m, d] = e.entry_date.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    if (!isDateInPayroll(date)) return false;
    if (temp) {
      if (temp.start_date && e.entry_date < temp.start_date) return false;
      if (temp.end_date && e.entry_date > temp.end_date) return false;
    }
    return true;
  }, [isDateInPayroll]);


  const totalHours = entries
    .filter(e => {
      const temp = temps.find(t => t.id === e.temporary_employee_id);
      return isEntryInPayroll(e, temp);
    })
    .reduce((s, e) => s + (Number(e.actual_hours) || 0), 0);

  return (
    <Card className="border-amber-300/60 mt-4 overflow-hidden shadow-sm">
      <CardHeader className="py-3 px-4 bg-gradient-to-r from-amber-50 to-transparent dark:from-amber-950/20 border-b border-amber-200/50">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-sm font-semibold flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <UserPlus className="h-4 w-4" />
            TEMPORARY STAFF — WEEK{!branchId && ' (ALL BRANCHES IN VIEW)'}
            <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px]">
              {temps.length} temp{temps.length === 1 ? '' : 's'}
            </Badge>
            {totalHours > 0 && (
              <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px]">
                {totalHours.toFixed(1)}h
              </Badge>
            )}
          </CardTitle>
          <Button size="sm" variant="outline" onClick={() => setShowAdd(true)} disabled={isLocked || !branchId} title={!branchId ? 'Choose a branch to add temporary staff' : ''} className="h-7 text-xs">
            {isLocked ? <Lock className="h-3 w-3 mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
            Add Temporary Employee
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loadState === 'failed' ? (
          <LoadError what="the temporary staff" onRetry={() => { setLoadState('loading'); void refresh(); }} />
        ) : loadState === 'loading' ? (
          <div className="p-6 text-center text-sm text-muted-foreground">Loading temporary staff...</div>
        ) : temps.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            No temporary employees this week. Use “Add Temporary Employee” to add ad-hoc staff.
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Layout matches regular employees: each day is two cells (start | end). Amber accents distinguish temp staff. */}
            <table className="w-full text-xs min-w-[1400px] border-collapse">
              <thead>
                <tr className="bg-amber-50/60 dark:bg-amber-950/30 border-b border-amber-200/60">
                  <th className="text-left px-3 py-2 w-40 font-bold sticky left-0 bg-amber-50/60 dark:bg-amber-950/30 z-10">NAME</th>
                  {weekDays.map((d, i) => {
                    const inPayroll = isDateInPayroll(d);
                    return (
                      <th
                        key={i}
                        colSpan={2}
                        className={`text-center border-x border-amber-200/40 min-w-[100px] py-1 ${inPayroll ? '' : 'bg-muted/40 opacity-60'}`}
                      >
                        <div className="font-bold">{DAYS_SHORT[i]}</div>
                        <div className="text-[10px] text-muted-foreground font-normal">{format(d, 'dd/MM')}</div>
                      </th>
                    );
                  })}
                  <th className="text-center px-2 py-2 font-bold bg-blue-50 dark:bg-blue-950/50 min-w-[60px]">HOURS</th>
                  <th className="text-center px-2 py-2 font-bold bg-amber-50 dark:bg-amber-950/50 min-w-[60px]">HOLIDAY</th>
                  <th className="text-center px-2 py-2 font-bold bg-rose-50 dark:bg-rose-950/50 min-w-[60px]">SICK</th>
                  <th className="text-center px-2 py-2 font-bold bg-purple-50 dark:bg-purple-950/50 min-w-[60px]">ADJ+/-</th>
                  <th className="text-center px-2 py-2 font-bold bg-emerald-50 dark:bg-emerald-950/50 min-w-[60px]">TOTAL</th>
                  <th className="text-center px-2 py-2 min-w-[80px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {temps.filter(t => matchesNameSearch(`${t.first_name || ''} ${t.last_name || ''}`, searchQuery)).map((temp, idx) => {
                  const empEntries = entries.filter(e => e.temporary_employee_id === temp.id);
                  const empHours = empEntries
                    .filter(e => isEntryInPayroll(e, temp))
                    .reduce((s, e) => s + (Number(e.actual_hours) || 0), 0);
                  const holiday = 0, sick = 0, adj = 0;
                  const empTotal = empHours + holiday + sick + adj;
                  const src = sourceLabel(temp);
                  return (
                    <tr key={temp.id} className={`border-b border-amber-200/30 ${idx % 2 === 0 ? 'bg-background' : 'bg-amber-50/20 dark:bg-amber-950/10'}`}>
                      <td className="px-3 py-2 sticky left-0 bg-inherit z-10 font-medium">
                        <div className="flex items-start gap-2">
                          <Badge variant="outline" className="bg-amber-100 border-amber-300 text-amber-800 text-[9px] px-1.5 py-0 mt-0.5">TEMP</Badge>
                          <div className="min-w-0">
                            <div className="font-medium truncate">{temp.first_name?.toUpperCase()} {temp.last_name?.toUpperCase()}</div>
                            {src && (
                              <div className="text-[10px] text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                <Building2 className="h-2.5 w-2.5" />{src}
                              </div>
                            )}
                            {!branchId && temp.branch?.name && <div className="text-[10px] font-semibold text-muted-foreground">at {temp.branch.name}</div>}
                            {temp.role && <div className="text-[10px] text-muted-foreground">{temp.role}</div>}
                            {temp.end_date && <div className="text-[10px] text-muted-foreground">Until {format(parseISO(temp.end_date), 'dd MMM')}</div>}
                          </div>
                        </div>
                      </td>
                      {weekDays.map((day, dayIdx) => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const entry = empEntries.find(e => e.entry_date === dateStr);
                        const inPayroll = isDateInPayroll(day);
                        const inRange = dateStr >= temp.start_date && (!temp.end_date || dateStr <= temp.end_date);
                        const cellKey = `${temp.id}-${dayIdx}`;
                        const editing = editingCell[cellKey];
                        const locked = lockedFor(temp);
                        const disabled = locked || !inPayroll || !inRange;

                        if (!inPayroll || !inRange) {
                          return (
                            <React.Fragment key={dayIdx}>
                              <td className="text-center text-muted-foreground bg-muted/50 opacity-50 px-1 border-l border-amber-200/30">—</td>
                              <td className="text-center text-muted-foreground bg-muted/50 opacity-50 px-1 border-r border-amber-200/30">—</td>
                            </React.Fragment>
                          );
                        }

                        const startVal = editing?.start ?? entry?.shift_start_time ?? '';
                        const endVal = editing?.end ?? entry?.shift_end_time ?? '';
                        const isEditing = !!editing;

                        return (
                          <React.Fragment key={dayIdx}>
                            <td className="text-center px-1 border-l border-amber-200/30 text-[10px]">
                              {isEditing ? (
                                <Input
                                  type="time"
                                  step={HALF_HOUR_TIME_STEP}
                                  value={startVal}
                                  disabled={disabled}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    // part-typed box reports '' : keep the saved time until it is whole
                                    if (v === '' && e.target.validity?.badInput) return;
                                    const snapped = snapToHalfHour(v);
                                    setEditingCell(p => ({ ...p, [cellKey]: { start: snapped, end: p[cellKey]?.end ?? endVal } }));
                                  }}
                                  className="h-6 text-[10px] p-1 w-full"
                                  data-temp-cell={cellKey}
                                  onBlur={(e) => {
                                    const next = e.relatedTarget as HTMLElement | null;
                                    if (next?.getAttribute?.('data-temp-cell') === cellKey) return;
                                    if (next?.getAttribute?.('data-temp-reset') === cellKey) return;
                                    saveCell(temp, day, DAYS_OF_WEEK[dayIdx], cellKey);
                                  }}
                                />
                              ) : (
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => setEditingCell(p => ({ ...p, [cellKey]: { start: entry?.shift_start_time || '', end: entry?.shift_end_time || '' } }))}
                                  className="cursor-pointer hover:bg-amber-100/40 dark:hover:bg-amber-900/30 px-1 py-0.5 rounded w-full disabled:opacity-50 disabled:cursor-not-allowed"
                                  title={disabled && locked ? 'Period is locked' : ''}
                                >
                                  {entry?.shift_start_time ? formatTime(entry.shift_start_time) : <span className="text-muted-foreground">-</span>}
                                </button>
                              )}
                            </td>
                            <td className="text-center px-1 border-r border-amber-200/30 text-[10px]">
                              {isEditing ? (
                                <div className="flex items-center gap-0.5">
                                  <Input
                                    type="time"
                                    step={HALF_HOUR_TIME_STEP}
                                    value={endVal}
                                    disabled={disabled}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      // part-typed box reports '' : keep the saved time until it is whole
                                      if (v === '' && e.target.validity?.badInput) return;
                                      const snapped = snapToHalfHour(v);
                                      setEditingCell(p => ({ ...p, [cellKey]: { start: p[cellKey]?.start ?? startVal, end: snapped } }));
                                    }}
                                    className="h-6 text-[10px] p-1 w-full"
                                    data-temp-cell={cellKey}
                                    onBlur={(e) => {
                                      const next = e.relatedTarget as HTMLElement | null;
                                      if (next?.getAttribute?.('data-temp-cell') === cellKey) return;
                                      if (next?.getAttribute?.('data-temp-reset') === cellKey) return;
                                      saveCell(temp, day, DAYS_OF_WEEK[dayIdx], cellKey);
                                    }}
                                  />
                                  {entry && (
                                    <button
                                      type="button"
                                      data-temp-reset={cellKey}
                                      onMouseDown={(e) => e.preventDefault()}
                                      onClick={() => saveCell(temp, day, DAYS_OF_WEEK[dayIdx], cellKey, { clear: true })}
                                      className="h-5 w-5 flex items-center justify-center rounded text-destructive hover:bg-destructive/10 shrink-0"
                                      title="Clear shift"
                                    ><X className="h-3 w-3" /></button>
                                  )}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => setEditingCell(p => ({ ...p, [cellKey]: { start: entry?.shift_start_time || '', end: entry?.shift_end_time || '' } }))}
                                  className="cursor-pointer hover:bg-amber-100/40 dark:hover:bg-amber-900/30 px-1 py-0.5 rounded w-full disabled:opacity-50 disabled:cursor-not-allowed"
                                  title={disabled && locked ? 'Period is locked' : ''}
                                >
                                  {entry?.shift_end_time ? formatTime(entry.shift_end_time) : <span className="text-muted-foreground">-</span>}
                                </button>
                              )}
                            </td>
                          </React.Fragment>
                        );
                      })}
                      <td className="text-center font-bold bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">{empHours > 0 ? empHours.toFixed(1) : 0}</td>
                      <td className="text-center text-muted-foreground bg-amber-50/40 dark:bg-amber-950/20">-</td>
                      <td className="text-center text-muted-foreground bg-rose-50/40 dark:bg-rose-950/20">-</td>
                      <td className="text-center text-muted-foreground bg-purple-50/40 dark:bg-purple-950/20">-</td>
                      <td className="text-center font-bold bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-700">{empTotal.toFixed(1)}</td>
                      <td className="text-center">
                        <div className="flex items-center justify-center gap-0.5">
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-blue-600" disabled={lockedFor(temp)} onClick={() => openEditTemp(temp)} title="Edit" aria-label="Edit temporary employee">
                            <Edit2 className="h-3 w-3" />
                          </Button>
                          {!temp.end_date && (
                            <Button variant="ghost" size="icon" className="h-6 w-6 text-amber-600" disabled={busy || lockedFor(temp)} onClick={once(() => endTemp(temp))} title="End engagement" aria-label="End engagement">
                              <Lock className="h-3 w-3" />
                            </Button>
                          )}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" disabled={lockedFor(temp)} title="Remove (recorded hours are kept)" aria-label="Remove temporary employee">
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Remove temporary employee?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  If {temp.first_name} {temp.last_name} has hours recorded, they are marked as finished and every
                                  recorded shift and total is kept. If they have no hours at all, they are deleted completely.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={once(() => deleteTemp(temp))} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remove</AlertDialogAction>
                              </AlertDialogFooter>

                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4" /> Add Temporary Employee</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>First Name *</Label>
                <Input value={newTemp.first_name} onChange={(e) => setNewTemp({ ...newTemp, first_name: e.target.value })} />
              </div>
              <div>
                <Label>Last Name</Label>
                <Input value={newTemp.last_name} onChange={(e) => setNewTemp({ ...newTemp, last_name: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Role / Position</Label>
              <Input placeholder="e.g. Cashier, Stock cover" value={newTemp.role} onChange={(e) => setNewTemp({ ...newTemp, role: e.target.value })} />
            </div>

            <div>
              <Label className="flex items-center gap-1"><Building2 className="h-3 w-3" /> Borrowed From</Label>
              <Select
                value={newTemp.source_branch_id}
                onValueChange={(v) => setNewTemp({ ...newTemp, source_branch_id: v, source_name: v === '__OTHER__' ? newTemp.source_name : '' })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select source branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                  <SelectItem value="__OTHER__">Other (external / agency)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newTemp.source_branch_id === '__OTHER__' && (
              <div>
                <Label>Source Name *</Label>
                <Input
                  placeholder="e.g. ABC Agency, Friend, External"
                  value={newTemp.source_name}
                  onChange={(e) => setNewTemp({ ...newTemp, source_name: e.target.value })}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="flex items-center gap-1"><Calendar className="h-3 w-3" /> Start Date *</Label>
                <Input type="date" value={newTemp.start_date} onChange={(e) => setNewTemp({ ...newTemp, start_date: e.target.value })} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Calendar className="h-3 w-3" /> End Date</Label>
                <Input type="date" value={newTemp.end_date} onChange={(e) => setNewTemp({ ...newTemp, end_date: e.target.value })} placeholder="Optional" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Leave End Date blank to keep the temp active. Use “End engagement” later to close them.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button onClick={once(handleAddTemp)} disabled={busy}>Add Temporary Employee</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Temporary Employee */}
      <Dialog open={!!editingTemp} onOpenChange={(o) => !o && setEditingTemp(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Edit2 className="h-4 w-4" /> Edit Temporary Employee</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>First Name *</Label>
                <Input value={editForm.first_name} onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })} />
              </div>
              <div>
                <Label>Last Name</Label>
                <Input value={editForm.last_name} onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Role / Position</Label>
              <Input value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} />
            </div>
            <div>
              <Label className="flex items-center gap-1"><Building2 className="h-3 w-3" /> Borrowed From</Label>
              <Select
                value={editForm.source_branch_id}
                onValueChange={(v) => setEditForm({ ...editForm, source_branch_id: v, source_name: v === '__OTHER__' ? editForm.source_name : '' })}
              >
                <SelectTrigger><SelectValue placeholder="Select source branch" /></SelectTrigger>
                <SelectContent>
                  {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  <SelectItem value="__OTHER__">Other (external / agency)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {editForm.source_branch_id === '__OTHER__' && (
              <div>
                <Label>Source Name *</Label>
                <Input value={editForm.source_name} onChange={(e) => setEditForm({ ...editForm, source_name: e.target.value })} />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="flex items-center gap-1"><Calendar className="h-3 w-3" /> Start Date *</Label>
                <Input type="date" value={editForm.start_date} onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Calendar className="h-3 w-3" /> End Date</Label>
                <Input type="date" value={editForm.end_date} onChange={(e) => setEditForm({ ...editForm, end_date: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTemp(null)}>Cancel</Button>
            <Button onClick={once(saveEditTemp)} disabled={busy}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
