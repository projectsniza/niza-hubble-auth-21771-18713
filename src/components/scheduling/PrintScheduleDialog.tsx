import { useEffect, useMemo, useRef, useState } from 'react';
import { eachDayOfInterval, endOfWeek, format } from 'date-fns';
import { Printer } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import LoadError from '@/components/shared/LoadError';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages, fetchInBatches } from '@/lib/supabasePagination';
import { calculateEntryWorkedHours, calculateTemporaryEntryHours } from '@/lib/timesheetCalculations';
import { buildWeeklyScheduleHtml, scheduleDayText, type ScheduleRow } from '@/lib/weeklySchedulePrint';

/** Everyone on the branch's schedule for one week (Monday to Sunday), read fresh from the database. */
async function loadSchedule(branchId: string, weekStart: string, weekEnd: string): Promise<{ branchName: string; rows: ScheduleRow[] }> {
  const [branch, sheets, temps] = await Promise.all([
    supabase.from('branches').select('name').eq('id', branchId).maybeSingle(),
    fetchAllPages<any>((from, to) => supabase
      .from('timesheets')
      .select('id, employee:employees(first_name, last_name, status, branch_id)')
      .eq('branch_id', branchId)
      .eq('week_start_date', weekStart)
      .order('id').range(from, to)),
    fetchAllPages<any>((from, to) => supabase
      .from('temporary_employees')
      .select('id, first_name, last_name, start_date, end_date')
      .eq('branch_id', branchId)
      .lte('start_date', weekEnd)
      .or(`end_date.is.null,end_date.gte.${weekStart}`)
      .order('id').range(from, to)),
  ]);
  if (branch.error) throw branch.error;

  const [entries, tempEntries] = await Promise.all([
    fetchInBatches(sheets.map(s => s.id), ids => fetchAllPages<any>((from, to) => supabase
      .from('timesheet_entries')
      .select('timesheet_id, entry_date, shift_start_time, shift_end_time, break_duration_minutes, actual_hours, holiday_hours, sick_hours')
      .in('timesheet_id', ids)
      .gte('entry_date', weekStart).lte('entry_date', weekEnd)
      .order('id').range(from, to))),
    fetchInBatches(temps.map(t => t.id), ids => fetchAllPages<any>((from, to) => supabase
      .from('temporary_timesheet_entries')
      .select('temporary_employee_id, entry_date, shift_start_time, shift_end_time, actual_hours')
      .in('temporary_employee_id', ids)
      .gte('entry_date', weekStart).lte('entry_date', weekEnd)
      .order('id').range(from, to))),
  ]);

  const nameOf = (p: { first_name?: string; last_name?: string }) => `${p.first_name || ''} ${p.last_name || ''}`.trim();
  const sum = (list: any[], hours: (e: any) => number) => list.reduce((total, e) => total + hours(e), 0);
  const byName = (a: ScheduleRow, b: ScheduleRow) => a.name.localeCompare(b.name);

  const staff = sheets.flatMap((sheet): ScheduleRow[] => {
    if (!sheet.employee) return [];
    const own = entries.filter(e => e.timesheet_id === sheet.id);
    // As in the weekly grid: people who left or moved to another branch are listed only for days they have here
    const gone = ['inactive', 'terminated', 'deleted'].includes(sheet.employee.status)
      || (sheet.employee.branch_id && sheet.employee.branch_id !== branchId);
    if (gone && !own.some(e => scheduleDayText(e))) return [];
    return [{ name: nameOf(sheet.employee), hours: sum(own, calculateEntryWorkedHours), entries: own }];
  });
  const temporary = temps.flatMap((temp): ScheduleRow[] => {
    const own = tempEntries.filter(e => e.temporary_employee_id === temp.id
      && e.entry_date >= temp.start_date && (!temp.end_date || e.entry_date <= temp.end_date));
    return own.some(e => scheduleDayText(e))
      ? [{ name: nameOf(temp), temporary: true, hours: sum(own, calculateTemporaryEntryHours), entries: own }]
      : [];
  });
  return { branchName: branch.data?.name || 'Branch', rows: [...staff.sort(byName), ...temporary.sort(byName)] };
}

interface Props {
  onClose: () => void;
  weeks: Date[];
  initialWeekIndex: number;
  initialBranchId: string;
  /** Branches to choose from. Empty for a store login, which prints its own branch. */
  branches: { id: string; name: string }[];
}

export function PrintScheduleDialog({ onClose, weeks, initialWeekIndex, initialBranchId, branches }: Props) {
  const [weekIndex, setWeekIndex] = useState(initialWeekIndex);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [showHours, setShowHours] = useState(true);
  const [schedule, setSchedule] = useState<{ branchName: string; rows: ScheduleRow[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);

  const days = useMemo(() => {
    const start = weeks[weekIndex] || weeks[0];
    return eachDayOfInterval({ start, end: endOfWeek(start, { weekStartsOn: 1 }) })
      .map(d => ({ date: format(d, 'yyyy-MM-dd'), weekday: format(d, 'EEEE'), label: format(d, 'dd MMM yyyy') }));
  }, [weeks, weekIndex]);
  const from = days[0].date;
  const to = days[6].date;

  useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    setSchedule(null);
    setFailed(false);
    loadSchedule(branchId, from, to)
      .then(result => { if (!cancelled) setSchedule(result); })
      .catch(error => {
        console.error('Schedule for printing could not be loaded:', error);
        if (!cancelled) setFailed(true);
      });
    return () => { cancelled = true; };
  }, [branchId, from, to, attempt]);

  const html = useMemo(() => schedule && schedule.rows.length > 0
    ? buildWeeklyScheduleHtml({ ...schedule, days, showHours, printedOn: format(new Date(), 'dd MMM yyyy, HH:mm') })
    : null, [schedule, days, showHours]);

  const print = () => {
    const page = frame.current?.contentWindow;
    page?.focus();
    page?.print();
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Print Weekly Schedule</DialogTitle>
          <DialogDescription>One A4 landscape sheet per week, Monday to Sunday.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-4">
          {branches.length > 0 && (
            <div className="space-y-1">
              <Label htmlFor="print-branch">Branch</Label>
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger id="print-branch" className="w-64"><SelectValue placeholder="Choose a branch" /></SelectTrigger>
                <SelectContent>
                  {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="print-week">Week</Label>
            <Select value={String(weekIndex)} onValueChange={v => setWeekIndex(Number(v))}>
              <SelectTrigger id="print-week" className="w-64"><SelectValue /></SelectTrigger>
              <SelectContent>
                {weeks.map((week, i) => (
                  <SelectItem key={i} value={String(i)}>
                    Week {i + 1}: {format(week, 'dd MMM')} - {format(endOfWeek(week, { weekStartsOn: 1 }), 'dd MMM yyyy')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 h-10">
            <Checkbox id="print-hours" checked={showHours} onCheckedChange={v => setShowHours(v === true)} />
            <Label htmlFor="print-hours">Show hours</Label>
          </div>
        </div>

        {!branchId ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Choose a branch to see its schedule.</p>
        ) : failed ? (
          <LoadError what="the schedule" onRetry={() => setAttempt(a => a + 1)} />
        ) : !schedule ? (
          <div className="flex items-center justify-center h-40"><NizaLoaderInline /></div>
        ) : !html ? (
          <p className="py-16 text-center text-sm text-muted-foreground">No schedule has been made for this branch and week yet.</p>
        ) : (
          <iframe ref={frame} title="Schedule preview" srcDoc={html} className="w-full h-[50vh] rounded-md border bg-white" />
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={print} disabled={!html}><Printer className="h-4 w-4 mr-2" />Print</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
