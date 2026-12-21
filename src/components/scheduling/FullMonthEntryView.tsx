import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { formatHours } from '@/lib/formatHours';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Calendar, Edit3, Lock, Printer } from 'lucide-react';
import { addWeeks, eachDayOfInterval, endOfWeek, format, startOfWeek } from 'date-fns';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { calculateEntryWorkedHours, calculatePayableWeekTotal, calculateTemporaryEntryHours } from '@/lib/timesheetCalculations';
import { matchesNameSearch } from '@/lib/nameSearch';

const DAYS_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const getPayrollPeriod = (m: Date) => ({
  start: new Date(m.getFullYear(), m.getMonth(), 21),
  end: new Date(m.getFullYear(), m.getMonth() + 1, 20),
});

const getPayrollWeeks = (m: Date) => {
  const { start, end } = getPayrollPeriod(m);
  const firstMonday = startOfWeek(start, { weekStartsOn: 1 });
  const weeks: Date[] = [];
  let cursor = firstMonday;
  while (cursor <= end) {
    weeks.push(cursor);
    // addWeeks keeps Monday 00:00 across the October/March clock change (adding 7x24h landed on Sunday 23:00)
    cursor = addWeeks(cursor, 1);
  }
  return weeks;
};

interface Props {
  currentMonth: Date;
  filterMode?: 'all' | 'organization' | 'branch';
  selectedOrg?: string;
  selectedBranch?: string;
  onJumpToWeek?: (weekIndex: number) => void;
  searchQuery?: string;
  /** Changes when timesheets were created elsewhere on the page */
  reloadToken?: number;
  onPrintWeek?: (weekIndex: number) => void;
}

interface EmpRow {
  employee_id: string;
  name: string;
  branch: string;
  branch_id: string;
  daily: number[]; // 7
  worked: number;
  holiday: number;
  sick: number;
  adj: number;
  timesheet_id?: string;
}

export function FullMonthEntryView({ currentMonth, filterMode, selectedOrg, selectedBranch, onJumpToWeek, searchQuery = '', reloadToken = 0, onPrintWeek }: Props) {
  const weeks = useMemo(() => getPayrollWeeks(currentMonth), [currentMonth]);
  const { start: payStart, end: payEnd } = useMemo(() => getPayrollPeriod(currentMonth), [currentMonth]);
  // Same branches as the single-week table: a store sees its branch, HR with chosen branches sees only those
  const { user } = useAuth();
  const scopeKey = user?.role === 'manager' && user.branchId
    ? user.branchId
    : user?.role === 'hr' ? (user.branchIds || []).join(',') : '';
  const [loading, setLoading] = useState(true);
  const [byWeek, setByWeek] = useState<Record<string, EmpRow[]>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Stable string keys for effect deps (Date objects + memo array reidentify each render).
  const monthKey = format(currentMonth, 'yyyy-MM');

  useEffect(() => {
    let cancelled = false;
    const scope = scopeKey ? scopeKey.split(',') : [];
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const rangeStart = format(weeks[0] || payStart, 'yyyy-MM-dd');
        const rangeEnd = format(
          weeks[weeks.length - 1] ? endOfWeek(weeks[weeks.length - 1], { weekStartsOn: 1 }) : payEnd,
          'yyyy-MM-dd'
        );

        // PostgREST caps responses at 1000 rows regardless of .limit(), so all
        // month-wide reads are paginated with .range().
        const PAGE = 1000;
        const fetchAllPages = async (build: (from: number, to: number) => any): Promise<any[]> => {
          const out: any[] = [];
          for (let from = 0; ; from += PAGE) {
            const { data, error } = await build(from, from + PAGE - 1);
            if (error) throw error;
            const rows = data || [];
            out.push(...rows);
            if (rows.length < PAGE) break;
          }
          return out;
        };

        // Active employees (scoped)
        const activeRequest = fetchAllPages((from, to) => {
          let empQ = supabase
            .from('employees')
            .select('id, first_name, last_name, branch_id, organization_id, branch:branches(name)')
            .in('status', ['active', 'onboarding', 'on_leave', 'awaiting_approval', 'awaiting_signature']);
          if (filterMode === 'organization' && selectedOrg) empQ = empQ.eq('organization_id', selectedOrg);
          if (filterMode === 'branch' && selectedBranch) empQ = empQ.eq('branch_id', selectedBranch);
          if (scope.length) empQ = empQ.in('branch_id', scope);
          return empQ.order('id').range(from, to);
        });
        // People who have left since: the weeks they worked stay listed, as in the single-week table
        const leaverRequest = fetchAllPages((from, to) => {
          let query = supabase
            .from('timesheets')
            .select('id, employee:employees!inner(id, first_name, last_name, branch_id, organization_id, branch:branches(name))')
            .in('employee.status', ['inactive', 'terminated', 'deleted'])
            .gte('week_start_date', rangeStart)
            .lte('week_start_date', rangeEnd);
          if (filterMode === 'organization' && selectedOrg) query = query.eq('employee.organization_id', selectedOrg);
          if (filterMode === 'branch' && selectedBranch) query = query.eq('employee.branch_id', selectedBranch);
          if (scope.length) query = query.in('employee.branch_id', scope);
          return query.order('id').range(from, to);
        });
        const tempEntriesRequest = fetchAllPages((from, to) =>
          supabase
            .from('temporary_timesheet_entries')
            .select('temporary_employee_id, branch_id, entry_date, actual_hours, shift_start_time, shift_end_time')
            .gte('entry_date', format(payStart, 'yyyy-MM-dd'))
            .lte('entry_date', format(payEnd, 'yyyy-MM-dd'))
            .order('id')
            .range(from, to)
        );
        const [activeEmps, leaverSheets, tempEntries] = await Promise.all([activeRequest, leaverRequest, tempEntriesRequest]);
        if (cancelled) return;
        const leavers = new Map<string, any>(leaverSheets.map((t: any) => [t.employee.id, t.employee]));
        const emps = [...activeEmps, ...leavers.values()];
        const empIds = emps.map((e: any) => e.id);
        // Timesheets restricted to these employees + date range
        // Batches are fetched in parallel (one after another took 30s+ for All Company);
        // Promise.all keeps batch order, so the rows come out exactly as before.
        const chunksOf = <T,>(arr: T[], size: number): T[][] => {
          const out: T[][] = [];
          for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
          return out;
        };
        const empChunk = 100;
        const tsList: any[] = (await Promise.all(chunksOf(empIds, empChunk).map(ids =>
          fetchAllPages((from, to) =>
            supabase
              .from('timesheets')
              .select('id, employee_id, week_start_date, total_adjustment_hours')
              .in('employee_id', ids)
              .gte('week_start_date', rangeStart)
              .lte('week_start_date', rangeEnd)
              .order('id')
              .range(from, to)
          )
        ))).flat();
        if (cancelled) return;

        const tsIds = tsList.map(t => t.id);

        // Index timesheet by employee+week, entries by timesheet id (O(1) lookups)
        const tsByEmpWeek = new Map<string, any[]>();
        tsList.forEach(t => {
          const key = `${t.employee_id}|${t.week_start_date}`;
          tsByEmpWeek.set(key, [...(tsByEmpWeek.get(key) || []), t]);
        });

        const entriesByTs = new Map<string, any[]>();
        if (tsIds.length) {
          const entBatches = await Promise.all(chunksOf(tsIds, 100).map(chunk =>
            fetchAllPages((from, to) =>
              supabase
                .from('timesheet_entries')
                .select('timesheet_id, entry_date, actual_hours, shift_start_time, shift_end_time, break_duration_minutes, holiday_hours, sick_hours, adjustment_hours')
                .in('timesheet_id', chunk)
                .order('id')
                .range(from, to)
            )
          ));
          if (cancelled) return;
          entBatches.forEach(ents => ents.forEach((e: any) => {
            const arr = entriesByTs.get(e.timesheet_id) || [];
            arr.push(e);
            entriesByTs.set(e.timesheet_id, arr);
          }));
        }


        const tempIds = Array.from(new Set((tempEntries || []).map((entry: any) => entry.temporary_employee_id)));
        const tempEmployees: any[] = (await Promise.all(chunksOf(tempIds, empChunk).map(ids =>
          fetchAllPages((from, to) =>
            supabase
              .from('temporary_employees')
              .select('id, first_name, last_name, branch_id, organization_id, start_date, end_date, source_name, source_branch_id, branch:branches!temporary_employees_branch_id_fkey(name)')
              .in('id', ids)
              .order('id')
              .range(from, to)
          )
        ))).flat();
        const tempBranchIds = Array.from(new Set([
          ...tempEmployees.map((temp: any) => temp.branch_id),
          ...tempEntries.map((entry: any) => entry.branch_id),
        ].filter(Boolean)));
        const tempBranches = tempBranchIds.length
          ? await fetchAllPages((from, to) => supabase
            .from('branches')
            .select('id, name')
            .in('id', tempBranchIds)
            .order('id')
            .range(from, to))
          : [];
        const tempBranchNameById = new Map(tempBranches.map((branch: any) => [branch.id, branch.name]));
        const tempById = new Map(tempEmployees.map((temp: any) => [temp.id, temp]));
        const bestTempEntryByIdentityDate = new Map<string, { identity: string; temp: any; entry: any; hours: number }>();
        (tempEntries || []).forEach((entry: any) => {
          const temp = tempById.get(entry.temporary_employee_id);
          if (!temp || (temp.start_date && entry.entry_date < temp.start_date) || (temp.end_date && entry.entry_date > temp.end_date)) return;
          const workBranchId = entry.branch_id || temp.branch_id;
          if (filterMode === 'organization' && selectedOrg && temp.organization_id !== selectedOrg) return;
          if (filterMode === 'branch' && selectedBranch && workBranchId !== selectedBranch) return;
          if (scope.length && !scope.includes(workBranchId)) return;
          const name = `${temp.first_name || ''} ${temp.last_name || ''}`.trim().toUpperCase();
          const identity = `${workBranchId}|${name}|${temp.source_branch_id || ''}|${String(temp.source_name || '').trim().toUpperCase()}`;
          const key = `${identity}|${entry.entry_date}`;
          const hours = calculateTemporaryEntryHours(entry);
          const existing = bestTempEntryByIdentityDate.get(key);
          if (!existing || hours > existing.hours) bestTempEntryByIdentityDate.set(key, { identity, temp, entry, hours });
        });

        const out: Record<string, EmpRow[]> = {};
        weeks.forEach(weekStart => {
          const wsStr = format(weekStart, 'yyyy-MM-dd');
          const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
          const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
          const dayIndex = new Map<string, number>();
          days.forEach((d, i) => dayIndex.set(format(d, 'yyyy-MM-dd'), i));
          const rows: EmpRow[] = [];

          (emps || []).forEach((emp: any) => {
            const employeeWeekSheets = tsByEmpWeek.get(`${emp.id}|${wsStr}`) || [];
            const daily = new Array(7).fill(0);
            let worked = 0, holiday = 0, sick = 0, adj = 0;
            const bestByDate = new Map<string, any>();
            employeeWeekSheets.forEach(t => {
              (entriesByTs.get(t.id) || []).forEach((entry: any) => {
                const existing = bestByDate.get(entry.entry_date);
                const score = calculateEntryWorkedHours(entry) + (Number(entry.holiday_hours) || 0) + (Number(entry.sick_hours) || 0) + (Number(entry.adjustment_hours) || 0);
                const existingScore = existing ? calculateEntryWorkedHours(existing) + (Number(existing.holiday_hours) || 0) + (Number(existing.sick_hours) || 0) + (Number(existing.adjustment_hours) || 0) : -Infinity;
                if (!existing || score > existingScore) bestByDate.set(entry.entry_date, entry);
              });
            });
            bestByDate.forEach((e: any) => {
                const idx = dayIndex.get(e.entry_date);
                if (idx === undefined) return;
                const inPayroll = days[idx] >= payStart && days[idx] <= payEnd;
                if (!inPayroll) return;
                const h = calculateEntryWorkedHours(e);
                daily[idx] = h;
                worked += h;
                holiday += Number(e.holiday_hours) || 0;
                sick += Number(e.sick_hours) || 0;
                adj += Number(e.adjustment_hours) || 0;
            });
            if ((employeeWeekSheets.length && !leavers.has(emp.id)) || worked || holiday || sick || adj) {
              rows.push({
                employee_id: emp.id,
                name: `${emp.first_name} ${emp.last_name}`,
                branch: emp.branch?.name || '—',
                branch_id: emp.branch_id,
                daily,
                worked,
                holiday,
                sick,
                adj,
                timesheet_id: employeeWeekSheets[0]?.id,
              });
            }
          });
          const tempRows = new Map<string, EmpRow>();
          bestTempEntryByIdentityDate.forEach(({ identity, temp, entry, hours }) => {
            const idx = dayIndex.get(entry.entry_date);
            if (idx === undefined) return;
            const key = `${identity}|${wsStr}`;
            let row = tempRows.get(key);
            if (!row) {
              row = {
                employee_id: `temp-${identity}`,
                name: `[TEMP] ${temp.first_name || ''} ${temp.last_name || ''}`.trim(),
                branch: tempBranchNameById.get(entry.branch_id || temp.branch_id) || temp.branch?.name || '—',
                branch_id: entry.branch_id || temp.branch_id,
                daily: new Array(7).fill(0),
                worked: 0,
                holiday: 0,
                sick: 0,
                adj: 0,
              };
              tempRows.set(key, row);
            }
            row.daily[idx] += hours;
            row.worked += hours;
          });
          rows.push(...tempRows.values());
          out[wsStr] = rows.sort(
            (a, b) => a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name)
          );
        });
        if (!cancelled) setByWeek(out);
      } catch (e) {
        console.error('FullMonthEntryView load failed', e);
        if (!cancelled) setLoadError((e as any)?.message || 'Could not load the timesheets.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKey, filterMode, selectedOrg, selectedBranch, reloadKey, reloadToken, scopeKey]);


  if (loading) {
    return <div className="flex items-center justify-center h-40"><NizaLoaderInline /></div>;
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-40 text-sm text-muted-foreground">
        <p>Could not load the timesheets: {loadError}</p>
        <Button size="sm" variant="outline" onClick={() => setReloadKey(k => k + 1)}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {weeks.map((weekStart, wi) => {
        const wsStr = format(weekStart, 'yyyy-MM-dd');
        const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
        const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
        const rows = (byWeek[wsStr] || []).filter(r => matchesNameSearch(r.name.replace(/^\[TEMP\]\s*/, ''), searchQuery));
        return (
          <Card key={wsStr} className="overflow-hidden shadow-sm">
            <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/5 to-transparent border-b">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" />
                  WEEK {wi + 1} • {format(weekStart, 'dd MMM')} – {format(weekEnd, 'dd MMM yyyy')}
                </CardTitle>
                <div className="flex items-center gap-2 flex-wrap">
                  {onPrintWeek && (
                    <Button size="sm" variant="outline" onClick={() => onPrintWeek(wi)}>
                      <Printer className="h-3.5 w-3.5 mr-1" /> Print
                    </Button>
                  )}
                  {onJumpToWeek && (
                    <Button size="sm" variant="outline" onClick={() => onJumpToWeek(wi)}>
                      <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit in Weekly View
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <ScrollArea className="w-full">
              <div className="min-w-[1100px]">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="w-40 sticky left-0 bg-muted/30 z-10 font-bold">NAME</TableHead>
                      {days.map((d, i) => {
                        const inPayroll = d >= payStart && d <= payEnd;
                        return (
                          <TableHead key={i} className={`text-center min-w-[60px] ${inPayroll ? '' : 'bg-muted/50 opacity-50'}`}>
                            <div className="font-bold">{DAYS_SHORT[i]}</div>
                            <div className="text-[10px] text-muted-foreground font-normal">{format(d, 'dd/MM')}</div>
                          </TableHead>
                        );
                      })}
                      <TableHead className="text-center bg-blue-50 dark:bg-blue-950/50 font-bold">HOURS</TableHead>
                      <TableHead className="text-center bg-amber-50 dark:bg-amber-950/50 font-bold">HOLIDAY</TableHead>
                      <TableHead className="text-center bg-rose-50 dark:bg-rose-950/50 font-bold">SICK</TableHead>
                      <TableHead className="text-center bg-purple-50 dark:bg-purple-950/50 font-bold">ADJ+/-</TableHead>
                      <TableHead className="text-center bg-emerald-50 dark:bg-emerald-950/50 font-bold">TOTAL</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableRow><TableCell colSpan={13} className="text-center text-muted-foreground py-4">No entries</TableCell></TableRow>
                    ) : (
                      (() => {
                        const grouped: Record<string, EmpRow[]> = {};
                        rows.forEach(r => { (grouped[r.branch] ||= []).push(r); });
                        return (
                          <>
                            {Object.entries(grouped).map(([branch, list]) => {
                              const branchWorked = list.reduce((s, r) => s + r.worked, 0);
                              const branchHoliday = list.reduce((s, r) => s + r.holiday, 0);
                              const branchSick = list.reduce((s, r) => s + r.sick, 0);
                              const branchAdj = list.reduce((s, r) => s + r.adj, 0);
                              const branchTotal = list.reduce((s, r) => s + calculatePayableWeekTotal({ worked: r.worked, holiday: r.holiday, sick: r.sick, adjustment: r.adj }), 0);

                              return (
                                <React.Fragment key={branch}>
                                  <TableRow className="bg-primary/5 hover:bg-primary/10">
                                    <TableCell colSpan={13} className="py-1.5 font-semibold text-primary text-xs">
                                      📍 {branch} <Badge variant="secondary" className="ml-1 text-[10px]">{list.length} staff</Badge>
                                    </TableCell>
                                  </TableRow>
                                  {list.map(r => {
                                    const total = calculatePayableWeekTotal({ worked: r.worked, holiday: r.holiday, sick: r.sick, adjustment: r.adj });
                                    return (
                                      <TableRow key={r.employee_id} className="hover:bg-muted/40">
                                        <TableCell className="font-medium sticky left-0 bg-background z-10">{r.name}</TableCell>
                                        {r.daily.map((h, di) => {
                                          const inP = days[di] >= payStart && days[di] <= payEnd;
                                          return (
                                            <TableCell key={di} className={`text-center ${inP ? '' : 'bg-muted/50 opacity-50'}`}>
                                              {h ? formatHours(h) : <span className="text-muted-foreground">-</span>}
                                            </TableCell>
                                          );
                                        })}
                                        <TableCell className="text-center font-semibold">{formatHours(r.worked)}</TableCell>
                                        <TableCell className="text-center text-amber-700">{formatHours(r.holiday)}</TableCell>
                                        <TableCell className="text-center text-rose-700">{formatHours(r.sick)}</TableCell>
                                        <TableCell className="text-center text-purple-700">{formatHours(r.adj)}</TableCell>
                                        <TableCell className="text-center font-bold text-emerald-700">{formatHours(total)}</TableCell>
                                      </TableRow>
                                    );
                                  })}
                                  {/* Branch Subtotal */}
                                  <TableRow className="bg-muted/50 font-semibold hover:bg-muted/50">
                                    <TableCell className="sticky left-0 bg-muted/50 z-10 text-xs font-bold">SUBTOTAL</TableCell>
                                    {days.map((d, di) => {
                                      const inP = d >= payStart && d <= payEnd;
                                      const daySum = list.reduce((s, r) => s + (r.daily[di] || 0), 0);
                                      return (
                                        <TableCell key={di} className={`text-center font-semibold ${inP ? '' : 'bg-muted/50 opacity-50'}`}>
                                          {daySum ? formatHours(daySum) : <span className="text-muted-foreground">-</span>}
                                        </TableCell>
                                      );
                                    })}
                                    <TableCell className="text-center font-semibold bg-blue-100/50 dark:bg-blue-900/30">{formatHours(branchWorked)}</TableCell>
                                    <TableCell className="text-center font-semibold bg-amber-100/50 dark:bg-amber-900/30 text-amber-700">{formatHours(branchHoliday)}</TableCell>
                                    <TableCell className="text-center font-semibold bg-rose-100/50 dark:bg-rose-900/30 text-rose-700">{formatHours(branchSick)}</TableCell>
                                    <TableCell className="text-center font-semibold bg-purple-100/50 dark:bg-purple-900/30 text-purple-700">{formatHours(branchAdj)}</TableCell>
                                    <TableCell className="text-center font-bold bg-emerald-100/50 dark:bg-emerald-900/30 text-emerald-700">{formatHours(branchTotal)}</TableCell>
                                  </TableRow>
                                </React.Fragment>
                              );
                            })}
                            {/* Week Total */}
                            <TableRow className="bg-primary/10 font-bold hover:bg-primary/10 border-t-2">
                              <TableCell className="sticky left-0 bg-primary/10 z-10 text-xs font-bold">WEEK TOTAL</TableCell>
                              {days.map((d, di) => {
                                const inP = d >= payStart && d <= payEnd;
                                const daySum = rows.reduce((s, r) => s + (r.daily[di] || 0), 0);
                                return (
                                  <TableCell key={di} className={`text-center font-bold ${inP ? '' : 'bg-muted/50 opacity-50'}`}>
                                    {daySum ? formatHours(daySum) : <span className="text-muted-foreground">-</span>}
                                  </TableCell>
                                );
                              })}
                              <TableCell className="text-center font-bold bg-blue-100 dark:bg-blue-900/50">
                                {formatHours(rows.reduce((s, r) => s + r.worked, 0))}
                              </TableCell>
                              <TableCell className="text-center font-bold bg-amber-100 dark:bg-amber-900/50 text-amber-700">
                                {formatHours(rows.reduce((s, r) => s + r.holiday, 0))}
                              </TableCell>
                              <TableCell className="text-center font-bold bg-rose-100 dark:bg-rose-900/50 text-rose-700">
                                {formatHours(rows.reduce((s, r) => s + r.sick, 0))}
                              </TableCell>
                              <TableCell className="text-center font-bold bg-purple-100 dark:bg-purple-900/50 text-purple-700">
                                {formatHours(rows.reduce((s, r) => s + r.adj, 0))}
                              </TableCell>
                              <TableCell className="text-center font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200">
                                {formatHours(rows.reduce((s, r) => s + calculatePayableWeekTotal({ worked: r.worked, holiday: r.holiday, sick: r.sick, adjustment: r.adj }), 0))}
                              </TableCell>
                            </TableRow>
                          </>
                        );
                      })()
                    )}
                  </TableBody>
                </Table>
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </Card>
        );
      })}
    </div>
  );
}
