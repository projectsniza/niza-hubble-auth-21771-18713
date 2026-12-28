import React, { useEffect, useMemo, useState } from 'react';
import LoadError from '@/components/shared/LoadError';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronLeft, ChevronRight, CalendarDays, Search } from 'lucide-react';
import { addMonths, format, startOfWeek, subMonths } from 'date-fns';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { fetchAllPages, fetchInBatches } from '@/lib/supabasePagination';
import { calculateEntryWorkedHours } from '@/lib/timesheetCalculations';
import { matchesNameSearch } from '@/lib/nameSearch';

// Payroll month: 21st of month M → 20th of month M+1.
const getPayrollPeriod = (m: Date) => ({
  start: new Date(m.getFullYear(), m.getMonth(), 21),
  end: new Date(m.getFullYear(), m.getMonth() + 1, 20),
});

interface Row {
  employee_id: string;
  name: string;
  left?: boolean;
  branch: string;
  worked: number;
  holiday: number;
  sick: number;
  earnedToDate: number;
  takenToDate: number;
  accumulated: number;
}

const LEFT_STATUSES = ['inactive', 'terminated', 'deleted'];

export function MonthlyHoursPanel() {
  const { user } = useAuth();
  const [month, setMonth] = useState<Date>(() => {
    const t = new Date();
    return t.getDate() < 21 ? subMonths(t, 1) : t;
  });
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const branchIdsKey = (user?.branchIds || []).join(',');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setFailed(false);
      try {
        const { start, end } = getPayrollPeriod(month);
        const startStr = format(start, 'yyyy-MM-dd');
        const endStr = format(end, 'yyyy-MM-dd');

        // Employees scoped by role. People who have left are read too and kept only for months they have hours in.
        // A new query for every page (one query object reused across pages stacked up its ordering).
        const empList = await fetchAllPages((from, to) => {
          let empQ = supabase
            .from('employees')
            .select('id, first_name, last_name, branch_id, status, branch:branches(name), user_id')
            .in('status', ['active', 'onboarding', 'on_leave', 'awaiting_approval', 'awaiting_signature', ...LEFT_STATUSES]);
          if (user?.role === 'manager' && user?.branchId) {
            empQ = empQ.eq('branch_id', user.branchId);
          }
          if (user?.branchIds?.length) {
            empQ = empQ.in('branch_id', user.branchIds);
          }
          if (user?.role === 'employee') {
            empQ = empQ.eq('user_id', user.id);
          }
          return empQ.order('id').range(from, to);
        });
        const ids = empList.map(e => e.id);
        if (cancelled) return;
        if (!ids.length) { setRows([]); return; }

        // The holiday year so far and this month overlap almost completely, so both are read in one go
        const yearStart = new Date(end.getFullYear(), 3, 1); // April 1 of same year as end
        const hyStart = end < yearStart ? new Date(end.getFullYear() - 1, 3, 1) : yearStart;
        const hyStartStr = format(hyStart, 'yyyy-MM-dd');
        // Monday of the first week of each, so all dated entries can be matched
        const monthMonday = format(startOfWeek(start, { weekStartsOn: 1 }), 'yyyy-MM-dd');
        const yearMonday = format(startOfWeek(hyStart, { weekStartsOn: 1 }), 'yyyy-MM-dd');
        const sheets: any[] = await fetchInBatches(ids, idChunk => fetchAllPages((from, to) => supabase.from('timesheets')
          .select('id, employee_id, week_start_date').in('employee_id', idChunk)
          .gte('week_start_date', monthMonday < yearMonday ? monthMonday : yearMonday)
          .lte('week_start_date', endStr).order('id').range(from, to)));
        if (cancelled) return;
        // Blank days add nothing to any figure here; leaving them out roughly halves the download
        const allEntries: any[] = await fetchInBatches(sheets.map(t => t.id), idChunk => fetchAllPages((from, to) => supabase
          .from('timesheet_entries')
          .select('timesheet_id, entry_date, actual_hours, shift_start_time, shift_end_time, break_duration_minutes, holiday_hours, sick_hours')
          .in('timesheet_id', idChunk).gte('entry_date', startStr < hyStartStr ? startStr : hyStartStr).lte('entry_date', endStr)
          .or('shift_start_time.not.is.null,shift_end_time.not.is.null,actual_hours.neq.0,holiday_hours.neq.0,sick_hours.neq.0')
          .order('id').range(from, to)));
        if (cancelled) return;

        const ts = sheets.filter(t => t.week_start_date >= monthMonday);
        const tsIds = ts.map(t => t.id);
        const tsByEmp: Record<string, string[]> = {};
        (ts || []).forEach(t => { (tsByEmp[t.employee_id] ||= []).push(t.id); });

        let entriesByEmp: Record<string, { w: number; h: number; s: number }> = {};
        if (tsIds.length) {
          const ents = allEntries.filter(e => e.entry_date >= startStr);
          const empByTs: Record<string, string> = {};
          (ts || []).forEach(t => { empByTs[t.id] = t.employee_id; });
          const bestByEmployeeDate = new Map<string, { employeeId: string; entry: any; activity: number }>();
          (ents || []).forEach((e: any) => {
            const eid = empByTs[e.timesheet_id];
            if (!eid) return;
            const activity = calculateEntryWorkedHours(e) + (Number(e.holiday_hours) || 0) + (Number(e.sick_hours) || 0);
            const key = `${eid}|${e.entry_date}`;
            const existing = bestByEmployeeDate.get(key);
            if (!existing || activity > existing.activity) bestByEmployeeDate.set(key, { employeeId: eid, entry: e, activity });
          });
          bestByEmployeeDate.forEach(({ employeeId, entry }) => {
            const a = (entriesByEmp[employeeId] ||= { w: 0, h: 0, s: 0 });
            a.w += calculateEntryWorkedHours(entry);
            a.h += Number(entry.holiday_hours) || 0;
            a.s += Number(entry.sick_hours) || 0;
          });
        }

        // Accumulated holiday balance through end of this month
        // Sum approved entries from holiday year start (April 1) up to end-of-month.
        const allTs = sheets.filter(t => t.week_start_date >= yearMonday);

        const ytdEntriesByEmp: Record<string, { worked: number; holiday: number }> = {};
        const bestYtdEntryByEmployeeDate = new Map<string, { employeeId: string; entry: any; activity: number }>();
        const employeeByTimesheet = new Map(allTs.map(t => [t.id, t.employee_id]));
        const ytdEntries = allEntries.filter(e => e.entry_date >= hyStartStr);
        ytdEntries.forEach((entry: any) => {
          const employeeId = employeeByTimesheet.get(entry.timesheet_id);
          if (!employeeId) return;
          const activity = calculateEntryWorkedHours(entry) + (Number(entry.holiday_hours) || 0);
          const key = `${employeeId}|${entry.entry_date}`;
          const existing = bestYtdEntryByEmployeeDate.get(key);
          if (!existing || activity > existing.activity) {
            bestYtdEntryByEmployeeDate.set(key, { employeeId, entry, activity });
          }
        });
        bestYtdEntryByEmployeeDate.forEach(({ employeeId, entry }) => {
          const totals = ytdEntriesByEmp[employeeId] ||= { worked: 0, holiday: 0 };
          totals.worked += calculateEntryWorkedHours(entry);
          totals.holiday += Number(entry.holiday_hours) || 0;
        });

        const hasLeft = (e: any) => LEFT_STATUSES.includes(e.status);
        const built: Row[] = empList
          .filter((e: any) => {
            if (!hasLeft(e)) return true;
            const m = entriesByEmp[e.id];
            return !!m && (m.w !== 0 || m.h !== 0 || m.s !== 0);
          })
          .map((e: any) => {
          const m = entriesByEmp[e.id] || { w: 0, h: 0, s: 0 };
          // Holiday accrual - same rule as the Holiday Balance tab / Holiday Working sheet:
          //   earned = (worked hours + holiday hours taken) / 52 weeks * 5.6 weeks
          const worked = ytdEntriesByEmp[e.id]?.worked || 0;
          const taken = ytdEntriesByEmp[e.id]?.holiday || 0;
          const earned = ((worked + taken) / 52) * 5.6;
          return {
            employee_id: e.id,
            name: `${e.first_name} ${e.last_name}`,
            left: hasLeft(e),
            branch: e.branch?.name || '—',
            worked: m.w,
            holiday: m.h,
            sick: m.s,
            earnedToDate: earned,
            takenToDate: taken,
            accumulated: earned - taken,
          };
        });

        if (!cancelled) setRows(built);
      } catch (error) {
        console.error('Monthly hours could not be loaded:', error);
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, user?.id, user?.role, user?.branchId, branchIdsKey, attempt]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r => matchesNameSearch(r.name, q) || r.branch.toLowerCase().includes(q));
  }, [rows, search]);

  const { start, end } = getPayrollPeriod(month);

  return (
    <Card className="shadow-sm">
      <CardHeader className="py-3 px-4 border-b bg-gradient-to-r from-primary/5 to-transparent">
        <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Monthly Working Hours & Accumulated Holiday
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee…"
                className="h-8 pl-7 w-48 text-xs"
              />
            </div>
            <div className="flex items-center gap-1 rounded-md border bg-background">
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setMonth(subMonths(month, 1))}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="px-2 text-xs font-medium min-w-[140px] text-center">
                {format(start, 'dd MMM')} – {format(end, 'dd MMM yyyy')}
              </span>
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setMonth(addMonths(month, 1))}>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {failed && !loading ? (
          <LoadError what="the monthly hours" onRetry={() => setAttempt(a => a + 1)} />
        ) : loading ? (
          <div className="flex items-center justify-center h-32"><NizaLoaderInline /></div>
        ) : (
          <Table className="text-xs">
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead className="text-right">Worked (mo)</TableHead>
                <TableHead className="text-right">Holiday Taken (mo)</TableHead>
                <TableHead className="text-right">Sick (mo)</TableHead>
                <TableHead className="text-right">Earned YTD</TableHead>
                <TableHead className="text-right">Taken YTD</TableHead>
                <TableHead className="text-right font-semibold">Accumulated Holiday</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-6">No data</TableCell></TableRow>
              ) : filtered.map(r => (
                <TableRow key={r.employee_id}>
                  <TableCell className="font-medium">
                    {r.name}
                    {r.left && <span className="ml-2 rounded border px-1 text-[10px] font-normal text-muted-foreground">Left</span>}
                  </TableCell>
                  <TableCell>{r.branch}</TableCell>
                  <TableCell className="text-right">{r.worked.toFixed(1)}</TableCell>
                  <TableCell className="text-right text-amber-700">{r.holiday.toFixed(1)}</TableCell>
                  <TableCell className="text-right text-rose-700">{r.sick.toFixed(1)}</TableCell>
                  <TableCell className="text-right">{r.earnedToDate.toFixed(1)}</TableCell>
                  <TableCell className="text-right">{r.takenToDate.toFixed(1)}</TableCell>
                  <TableCell className={`text-right font-semibold ${r.accumulated < 0 ? 'text-destructive' : 'text-emerald-700'}`}>
                    {r.accumulated.toFixed(1)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
