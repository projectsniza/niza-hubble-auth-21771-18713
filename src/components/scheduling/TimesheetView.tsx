import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import LoadError from '@/components/shared/LoadError';
import ConfirmDeleteButton from '@/components/shared/ConfirmDeleteButton';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import { logActivity } from '@/hooks/useActivityLogs';
import { formatHours } from '@/lib/formatHours';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import CodeVerification from '@/components/auth/CodeVerification';
import { 
  isStoreSchedulingVerified, 
  setStoreSchedulingVerified, 
  send2FACode, 
  verify2FACode,
  isTwoFactorAuthEnabledSync,
  getTwoFactorAuthEnabled,
  subscribeToTwoFactorSetting
} from '@/lib/twoFactorAuth';
import {
  isTimesheetSessionVerified,
  setTimesheetSessionVerified,
  clearTimesheetSessionVerified,
  getTimesheetVerificationModeSync,
  isTimesheetPasscodeConfiguredSync,
  getTimesheetSecurityConfig,
  subscribeToTimesheetSecurity,
  type TimesheetVerificationMode,
} from '@/lib/timesheetSecurity';
import { TimesheetPasscodeModal } from './TimesheetPasscodeModal';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { 
  ChevronLeft, ChevronRight, Save, Check, 
  Download, Loader2, Users, Plus, Search, Calendar, Clock,
  FileSpreadsheet, Edit3, CheckCircle2, XCircle, X, Shield,
  KeyRound, Lock, ShieldCheck, Trash2, Printer, RefreshCw, Undo2 } from 'lucide-react';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { format, startOfWeek, endOfWeek, eachDayOfInterval, eachWeekOfInterval, addMonths, subMonths } from 'date-fns';
import { toast } from 'sonner';
import { OrgBranchFilter } from '@/components/filters/OrgBranchFilter';
import { TimesheetMonthLock } from './TimesheetMonthLock';
import { MonthCloseReminder } from './MonthCloseReminder';
import { TempStaffSection } from './TempStaffSection';
import { snapToHalfHour, HALF_HOUR_TIME_STEP } from '@/lib/timeSnap';
import { FullMonthEntryView } from './FullMonthEntryView';
import { chunkValues, fetchAllPages, fetchInBatches } from '@/lib/supabasePagination';
import { PrintScheduleDialog } from './PrintScheduleDialog';
import { EDITOR_FIELDS, editorSignature, lockMonthOfWeek } from '@/lib/timesheetEditing';
import { calculateEntryWorkedHours, calculatePayableWeekTotal, calculateShiftHours, calculateTemporaryEntryHours, sumDatedTimesheetEntries } from '@/lib/timesheetCalculations';
import { exportTimesheetWorkbook, includeTemporaryEmployeesInMonthlyExport, type ExcelShiftEntry, type ExcelEmployeeWeek, type ExcelMonthlySection, type ExcelWeekSection } from '@/lib/timesheetExcelExport';
import { matchesNameSearch } from '@/lib/nameSearch';

interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  organization_id: string;
  branch_id: string;
  status?: string;
  branch?: { name: string };
}

interface TimesheetEntry {
  id?: string;
  entry_date: string;
  day_of_week: string;
  shift_start_time: string | null;
  shift_end_time: string | null;
  break_duration_minutes: number;
  actual_hours: number;
  holiday_hours: number;
  sick_hours: number;
  adjustment_hours: number;
  entry_type: string;
  notes: string;
}

interface Timesheet {
  id: string;
  employee_id: string;
  organization_id?: string;
  branch_id?: string;
  week_start_date: string;
  week_end_date: string;
  status: string;
  total_worked_hours: number;
  total_holiday_hours: number;
  total_sick_hours: number;
  total_adjustment_hours: number;
  notes: string | null;
  employee?: Employee;
  branch?: { name: string };
  entries?: TimesheetEntry[];
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAYS_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

// PostgREST caps every response at 1000 rows regardless of .limit(), so every
// month-wide read must be paginated with .range() or totals silently truncate.
// Payroll period: 21st of selected month to 20th of next month
const getPayrollPeriod = (month: Date) => {
  const year = month.getFullYear();
  const m = month.getMonth();
  return {
    start: new Date(year, m, 21),
    end: new Date(year, m + 1, 20),
  };
};

const getPayrollWeeks = (month: Date) => {
  const { start, end } = getPayrollPeriod(month);
  // Include the week that contains the payroll start date (Monday-based),
  // even if that Monday falls before the 21st. This ensures entries on the
  // 21st/22nd (Sat/Sun) appear in Week 1 of the monthly consolidation.
  const firstWeekMonday = startOfWeek(start, { weekStartsOn: 1 });
  const weeks = eachWeekOfInterval({ start: firstWeekMonday, end }, { weekStartsOn: 1 });
  return weeks.slice(0, 6);
};

const getCurrentPayrollWeekIndex = (weeks: Date[]) => {
  const today = new Date();
  const todayWeekStart = startOfWeek(today, { weekStartsOn: 1 });
  const index = weeks.findIndex(w => format(w, 'yyyy-MM-dd') === format(todayWeekStart, 'yyyy-MM-dd'));
  return index >= 0 ? index : 0;
};

const isDateInPayrollPeriod = (date: Date, payrollMonth: Date) => {
  const { start, end } = getPayrollPeriod(payrollMonth);
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return d >= start && d <= end;
};

const parseLocalDate = (dateString: string) => {
  const [yy, mm, dd] = String(dateString).split('-').map(Number);
  return new Date(yy, (mm || 1) - 1, dd || 1);
};

const isDateStringInPayrollPeriod = (dateString: string | null | undefined, payrollMonth: Date) => {
  if (!dateString) return false;
  return isDateInPayrollPeriod(parseLocalDate(dateString), payrollMonth);
};

const getEmployeeMonthlyKey = (employee?: Employee | null) => {
  const branchName = employee?.branch?.name || 'Unassigned';
  return `${branchName}::${employee?.id || 'missing'}`;
};

const getTimesheetMonthlyKey = (timesheet?: Timesheet | null) => {
  const branchName = timesheet?.branch?.name || timesheet?.employee?.branch?.name || 'Unassigned';
  return `${branchName}::${timesheet?.employee_id || timesheet?.employee?.id || 'missing'}`;
};

const getTimesheetBranchName = (timesheet?: Timesheet | null) =>
  timesheet?.branch?.name || timesheet?.employee?.branch?.name || 'Unassigned';

// Sum a timesheet's hours restricted to dates within the payroll period
// (21st - 20th). Falls back to stored totals only when entries aren't loaded.
// A time box that is part-typed (e.g. hour entered, minutes not yet, or one part deleted) reports an
// empty value. Treating that as "cleared" erased the saved time, so it is ignored until it is whole.
const isHalfTypedTime = (el: HTMLInputElement) => el.value === '' && !!el.validity?.badInput;

const getTsInPeriodTotals = (ts: any, payrollMonth: Date) => {
  const { start, end } = getPayrollPeriod(payrollMonth);
  const entries = ts?.entries as Array<any> | undefined;
  if (!Array.isArray(entries)) {
    return {
      worked: Number(ts?.total_worked_hours) || 0,
      holiday: Number(ts?.total_holiday_hours) || 0,
      sick: Number(ts?.total_sick_hours) || 0,
      adj: Number(ts?.total_adjustment_hours) || 0,
    };
  }
  const totals = sumDatedTimesheetEntries(
    entries,
    format(start, 'yyyy-MM-dd'),
    format(end, 'yyyy-MM-dd'),
  );
  return { worked: totals.worked, holiday: totals.holiday, sick: totals.sick, adj: totals.adjustment };
};

const entryTotal = (entry: Partial<TimesheetEntry> | null | undefined) =>
  (Number(entry?.actual_hours) || 0) +
  (Number(entry?.holiday_hours) || 0) +
  (Number(entry?.sick_hours) || 0) +
  (Number(entry?.adjustment_hours) || 0);

// Someone who has left (deactivated, dismissed or deleted) stays in the history of the weeks and months they
// worked. They are simply not listed for a week or month where nothing was recorded for them.
// This only decides who is LISTED: no hours or totals are calculated differently.
const LEFT_STATUSES = ['inactive', 'terminated', 'deleted'];
const hasLeft = (emp?: { status?: string } | null) => Boolean(emp?.status && LEFT_STATUSES.includes(emp.status));

// Which payroll month locks a week, and what counts as a changed day in the edit panel: see timesheetEditing.ts
const NOT_SAVED_LOCKED = 'Not saved: this payroll month is locked for this branch, or you do not have permission to change this timesheet.';
const SHEET_SELECT = '*, branch:branches(name), employee:employees(id, status, first_name, last_name, organization_id, branch_id, branch:branches(name))';
const timesheetHasRecordedTime = (ts: { total_worked_hours?: number; total_holiday_hours?: number; total_sick_hours?: number; total_adjustment_hours?: number; entries?: Partial<TimesheetEntry>[] }) =>
  (Number(ts.total_worked_hours) || 0) !== 0 ||
  (Number(ts.total_holiday_hours) || 0) !== 0 ||
  (Number(ts.total_sick_hours) || 0) !== 0 ||
  (Number(ts.total_adjustment_hours) || 0) !== 0 ||
  (ts.entries || []).some((e) => entryTotal(e) !== 0);

const getWeeklyEntrySignature = (entry: Partial<TimesheetEntry> | null | undefined) => [
  entry?.shift_start_time || '',
  entry?.shift_end_time || '',
  Number(entry?.actual_hours) || 0,
  Number(entry?.holiday_hours) || 0,
  Number(entry?.sick_hours) || 0,
  Number(entry?.adjustment_hours) || 0,
  Number(entry?.break_duration_minutes) || 0,
  entry?.entry_type || '',
].join('|');

export function TimesheetView() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  // Month-wide data loads after the week is shown; the Monthly tab waits for it
  const [monthLoading, setMonthLoading] = useState(true);
  const [weekFailed, setWeekFailed] = useState(false);
  const [monthFailed, setMonthFailed] = useState(false);
  const [tempMonth, setTempMonth] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [tempVersion, setTempVersion] = useState(0); // goes up when temporary staff or their hours change
  const [lockVersion, setLockVersion] = useState(0); // goes up when the month is locked or unlocked
  const [fullViewVersion, setFullViewVersion] = useState(0);
  const [printWeekIndex, setPrintWeekIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [viewTab, setViewTab] = useState<'weekly' | 'monthly'>('weekly');
  const [entryView, setEntryView] = useState<'full' | 'single'>(() => (localStorage.getItem('scheduling.entryView') as any) || 'full');
  useEffect(() => { localStorage.setItem('scheduling.entryView', entryView); }, [entryView]);
  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    const today = new Date();
    // Payroll cycle is 21st - 20th. Before the 21st we are still in the previous month's payroll.
    return today.getDate() < 21 ? subMonths(today, 1) : today;
  });
  const [selectedWeekIndex, setSelectedWeekIndex] = useState(() => {
    const today = new Date();
    const base = today.getDate() < 21 ? subMonths(today, 1) : today;
    const weeks = getPayrollWeeks(base);
    return getCurrentPayrollWeekIndex(weeks);
  });
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [allMonthTimesheets, setAllMonthTimesheets] = useState<Timesheet[]>([]);
  const [selectedTimesheet, setSelectedTimesheet] = useState<Timesheet | null>(null);
  const [entries, setEntries] = useState<TimesheetEntry[]>([]);
  const [showEditPanel, setShowEditPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [organizations, setOrganizations] = useState<{ id: string; name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string; organization_id: string }[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'organization' | 'branch'>('all');
  const [selectedOrg, setSelectedOrg] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [lastMonthAdjustment, setLastMonthAdjustment] = useState<Record<string, number>>({});
  const [inlineEditing, setInlineEditing] = useState<Record<string, Record<string, { start: string; end: string }>>>({});
  const [isMonthLocked, setIsMonthLocked] = useState<boolean>(false);
  // "branch|month start" of every locked branch for this payroll month and the next (the last week can belong to the next)
  const [lockedKeys, setLockedKeys] = useState<Set<string>>(() => new Set());
  // Per-branch weekly hour targets (Super Admin configures via the "Hour Targets" tab)
  const [targetsVersion, setTargetsVersion] = useState(0);
  const [branchTargets, setBranchTargets] = useState<Record<string, { target: number; low: number; high: number }>>({});
  // Per-branch temporary-staff hours for the current week (used in target indicator + summary)
  const [tempHoursByBranch, setTempHoursByBranch] = useState<Record<string, number>>({});
  // Monthly temp staff consolidation: branch -> array of { name, weekly[], total }
  const [monthlyTempByBranch, setMonthlyTempByBranch] = useState<Record<string, Array<{
    id: string; name: string; source: string | null; weeklyHours: number[]; totalHours: number;
  }>>>({});

  // Role & Permissions for Scheduling
  const isStoreAccount = user?.role === 'manager' || !['super_admin', 'admin', 'hr'].includes(user?.role || '');
  const canExport = ['super_admin', 'admin', 'hr'].includes(user?.role || '');

  // Timesheets & Rota Verification State (Passcode, 2FA, or Disabled)
  const [isStoreVerified, setIsStoreVerified] = useState(() => {
    if (['super_admin', 'admin', 'hr'].includes(user?.role || '')) return true;
    const mode = getTimesheetVerificationModeSync();
    if (mode === 'disabled') return true;
    if (mode === 'passcode' && !isTimesheetPasscodeConfiguredSync()) return true;
    return false;
  });
  const [tsVerificationMode, setTsVerificationMode] = useState<TimesheetVerificationMode>(() => getTimesheetVerificationModeSync());
  const [isPasscodeConfigured, setIsPasscodeConfigured] = useState<boolean>(() => isTimesheetPasscodeConfiguredSync());
  const [passcodeModalOpen, setPasscodeModalOpen] = useState(false);
  const [store2FAOpen, setStore2FAOpen] = useState(false);
  const [storeChallengeToken, setStoreChallengeToken] = useState<string | null>(null);
  const [isSendingStore2FA, setIsSendingStore2FA] = useState(false);
  const [pendingStoreAction, setPendingStoreAction] = useState<(() => void) | null>(null);
  const isSendingStore2FARef = useRef(false);
  const lastStore2FATriggerTimeRef = useRef<number>(0);
  const hasPromptedInitialModalRef = useRef(false);

  // When store accounts open the scheduling module, require entering the passcode each time
  useEffect(() => {
    if (isStoreAccount && tsVerificationMode === 'passcode' && isPasscodeConfigured && !hasPromptedInitialModalRef.current) {
      hasPromptedInitialModalRef.current = true;
      clearTimesheetSessionVerified();
      setIsStoreVerified(false);
      setPasscodeModalOpen(true);
    }
  }, [isStoreAccount, tsVerificationMode, isPasscodeConfigured]);

  const isTimesheetLockedForStore = isStoreAccount && !isStoreVerified && tsVerificationMode === 'passcode' && isPasscodeConfigured;

  const triggerStore2FA = useCallback(async () => {
    if (!user?.email) {
      toast.error('Store account email not found');
      return;
    }
    // Prevent multiple requests if already in-flight or if already opened/requested within the last 30 seconds
    const now = Date.now();
    if (isSendingStore2FARef.current) {
      return;
    }
    if (store2FAOpen && storeChallengeToken) {
      return;
    }
    if (now - lastStore2FATriggerTimeRef.current < 30000 && storeChallengeToken) {
      setStore2FAOpen(true);
      return;
    }

    isSendingStore2FARef.current = true;
    lastStore2FATriggerTimeRef.current = now;
    setIsSendingStore2FA(true);
    try {
      const res = await send2FACode(user.email, 'store_scheduling');
      if (!res.success || !res.challengeToken) {
        toast.error(res.error || 'Failed to send store scheduling verification code');
        return;
      }
      setStoreChallengeToken(res.challengeToken);
      setStore2FAOpen(true);
      toast.info(`A 2-step verification code was sent to ${user.email}`);
    } finally {
      setIsSendingStore2FA(false);
      isSendingStore2FARef.current = false;
    }
  }, [user?.email, store2FAOpen, storeChallengeToken]);

  // Active branch context for branch-wise passcode enforcement
  const activeBranchId = useMemo(() => {
    if (selectedBranch && selectedBranch !== 'all') return selectedBranch;
    if (user?.branchId) return user.branchId;
    if (user?.branchIds && user.branchIds.length > 0) return user.branchIds[0];
    if (branches && branches.length === 1) return branches[0].id;
    if (employees && employees.length > 0) {
      const empBranchIds = Array.from(new Set(employees.map(e => e.branch_id).filter(Boolean)));
      if (empBranchIds.length === 1) return empBranchIds[0];
    }
    return undefined;
  }, [selectedBranch, user?.branchId, user?.branchIds, branches, employees]);

  const activeBranchName = useMemo(() => {
    if (!activeBranchId) return undefined;
    const found = branches.find(b => b.id === activeBranchId);
    return found?.name;
  }, [activeBranchId, branches]);

  const checkStoreVerification = useCallback((action: () => void, targetBranchId?: string): boolean => {
    const mode = getTimesheetVerificationModeSync();

    // 1. Disabled mode -> direct access without prompts
    if (mode === 'disabled') {
      setIsStoreVerified(true);
      action();
      return true;
    }

    const branchToCheck = targetBranchId || activeBranchId;

    // 2. Passcode mode: Store managers and scheduling users must enter the Super Admin passcode
    if (mode === 'passcode') {
      // Until passcode is set by Super Admin (branch or global default), normal access only
      if (!isTimesheetPasscodeConfiguredSync(branchToCheck)) {
        setIsStoreVerified(true);
        action();
        return true;
      }

      if (isTimesheetSessionVerified(branchToCheck)) {
        setIsStoreVerified(true);
        action();
        return true;
      }

      setIsStoreVerified(false);
      setPendingStoreAction(() => action);
      setPasscodeModalOpen(true);
      return false;
    }

    // 3. Two-Factor (2FA) mode
    if (mode === 'two_factor') {
      if (isTimesheetSessionVerified(branchToCheck)) {
        setIsStoreVerified(true);
        action();
        return true;
      }

      setIsStoreVerified(false);
      setPendingStoreAction(() => action);
      triggerStore2FA();
      return false;
    }

    setIsStoreVerified(true);
    action();
    return true;
  }, [triggerStore2FA, activeBranchId]);

  const checkStore2FA = checkStoreVerification;

  // Listen for session unlock / lock custom events & auto-lock timeout
  useEffect(() => {
    const handleUnlocked = () => setIsStoreVerified(true);
    const handleLocked = () => setIsStoreVerified(false);

    window.addEventListener('niza_timesheet_session_unlocked', handleUnlocked);
    window.addEventListener('niza_timesheet_session_locked', handleLocked);

    // Auto-lock check: ensure that when duration expires, status re-locks immediately
    const interval = setInterval(() => {
      const mode = getTimesheetVerificationModeSync();
      if (mode === 'passcode' && isTimesheetPasscodeConfiguredSync()) {
        const verified = isTimesheetSessionVerified();
        setIsStoreVerified((prev) => {
          if (prev && !verified) return false;
          return prev;
        });
      }
    }, 3000);

    return () => {
      window.removeEventListener('niza_timesheet_session_unlocked', handleUnlocked);
      window.removeEventListener('niza_timesheet_session_locked', handleLocked);
      clearInterval(interval);
    };
  }, []);

  // Synchronize Timesheet security settings and global 2FA
  useEffect(() => {
    let mounted = true;

    getTimesheetSecurityConfig().then((cfg) => {
      if (mounted) {
        setTsVerificationMode(cfg.mode);
        setIsPasscodeConfigured(cfg.isPasscodeSet);
        if (cfg.mode === 'disabled' || (cfg.mode === 'passcode' && !cfg.isPasscodeSet)) {
          setIsStoreVerified(true);
          setStore2FAOpen(false);
          setPasscodeModalOpen(false);
        } else if (isStoreAccount && cfg.mode === 'passcode') {
          setIsStoreVerified((prev) => prev && isTimesheetSessionVerified());
        } else {
          setIsStoreVerified(isTimesheetSessionVerified());
        }
      }
    });

    const unsubscribeTs = subscribeToTimesheetSecurity((cfg) => {
      setTsVerificationMode(cfg.mode);
      setIsPasscodeConfigured(cfg.isPasscodeSet);
      if (cfg.mode === 'disabled' || (cfg.mode === 'passcode' && !cfg.isPasscodeSet)) {
        setIsStoreVerified(true);
        setStore2FAOpen(false);
        setPasscodeModalOpen(false);
      } else if (isStoreAccount && cfg.mode === 'passcode') {
        setIsStoreVerified((prev) => prev && isTimesheetSessionVerified());
      } else {
        setIsStoreVerified(isTimesheetSessionVerified());
      }
    });

    const unsubscribe2FA = subscribeToTwoFactorSetting(() => {
      getTimesheetSecurityConfig().then((cfg) => {
        if (mounted) {
          setTsVerificationMode(cfg.mode);
          setIsPasscodeConfigured(cfg.isPasscodeSet);
        }
      });
    });

    return () => {
      mounted = false;
      unsubscribeTs();
      unsubscribe2FA();
    };
  }, []);

  const canViewFilters = user?.role === 'super_admin' || user?.role === 'hr';
  // Keyed on the ids: the login is refreshed in the background with a new list object, which must not reload everything
  const branchIdsKey = (user?.branchIds || []).join(',');
  const scopedBranchIds = useMemo(() => branchIdsKey ? branchIdsKey.split(',') : [], [branchIdsKey]);
  
  const monthWeeks = useMemo(() => getPayrollWeeks(currentMonth), [currentMonth]);
  const currentWeekStart = monthWeeks[selectedWeekIndex] || monthWeeks[0];
  const weekEnd = currentWeekStart ? endOfWeek(currentWeekStart, { weekStartsOn: 1 }) : new Date();
  const weekDays = currentWeekStart ? eachDayOfInterval({ start: currentWeekStart, end: weekEnd }) : [];
  // What is on screen now. A refresh after a slow save must load this week, not the week that was open when saving began.
  // The organisation / branch picked in the filter is loaded from the database, not filtered afterwards, so one branch loads quickly
  const serverFilter = canViewFilters && filterMode === 'branch' && selectedBranch
    ? { branchId: selectedBranch, orgId: '' }
    : canViewFilters && filterMode === 'organization' && selectedOrg
      ? { branchId: '', orgId: selectedOrg }
      : { branchId: '', orgId: '' };
  const onScreen = useRef({ weekStart: currentWeekStart, month: currentMonth, filter: serverFilter });
  onScreen.current = { weekStart: currentWeekStart, month: currentMonth, filter: serverFilter };

  // A new month reloads everything. Moving between weeks of the same month only
  // reloads that week: the month-wide data does not depend on the week, and
  // refetching it made every week switch show an empty table for a long time.
  const loadedMonthKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const monthKey = format(currentMonth, 'yyyy-MM');
    // Unfinished grid edits belong to the week being left
    setInlineEditing({});
    if (loadedMonthKeyRef.current !== monthKey) {
      loadedMonthKeyRef.current = monthKey;
      fetchData();
      fetchOrganizationsAndBranches();
    } else {
      fetchData({ weekOnly: true });
    }
  }, [currentMonth, selectedWeekIndex]);

  // Picking another organisation or branch loads just that part (the first run is the load above)
  const filterKey = `${serverFilter.branchId}|${serverFilter.orgId}`;
  const loadedFilterKeyRef = useRef(filterKey);
  useEffect(() => {
    if (loadedFilterKeyRef.current === filterKey) return;
    loadedFilterKeyRef.current = filterKey;
    setInlineEditing({});
    fetchData();
  }, [filterKey]);

  // Fetch weekly hour targets (one row per branch) - accessible to all roles via RLS
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('branch_weekly_hour_targets')
        .select('branch_id, target_hours, low_threshold_hours, high_threshold_hours');
      if (error) { console.error('Hour targets could not be loaded:', error); return; }
      const map: Record<string, { target: number; low: number; high: number }> = {};
      (data || []).forEach((t: any) => {
        map[t.branch_id] = {
          target: Number(t.target_hours) || 0,
          low: Number(t.low_threshold_hours) || 0,
          high: Number(t.high_threshold_hours) || 0,
        };
      });
      setBranchTargets(map);
    })();
  }, [targetsVersion]);

  // Fetch temp-staff actual hours per branch for the currently-viewed week
  useEffect(() => {
    if (!currentWeekStart) return;
    let cancelled = false;
    setTempHoursByBranch({});
    (async () => {
      const weekStartStr = format(currentWeekStart, 'yyyy-MM-dd');
      const data = await fetchAllPages((from, to) => supabase
        .from('temporary_timesheet_entries')
        .select('temporary_employee_id, branch_id, entry_date, actual_hours')
        .eq('week_start_date', weekStartStr)
        .order('id')
        .range(from, to));
      const bestByEmpDate = new Map<string, { branchId: string; hours: number }>();
      (data || []).forEach((row: any) => {
        if (!isDateStringInPayrollPeriod(row.entry_date, currentMonth)) return;
        const key = `${row.temporary_employee_id || ''}|${row.entry_date}`;
        const h = Number(row.actual_hours) || 0;
        const ex = bestByEmpDate.get(key);
        if (!ex || h > ex.hours) {
          bestByEmpDate.set(key, { branchId: row.branch_id, hours: h });
        }
      });
      const map: Record<string, number> = {};
      bestByEmpDate.forEach(({ branchId, hours }) => {
        if (branchId) map[branchId] = (map[branchId] || 0) + hours;
      });
      if (!cancelled) setTempHoursByBranch(map);
    })().catch(error => {
      console.error('Temporary staff hours could not be loaded:', error);
      if (!cancelled) toast.error('Temporary staff hours could not be loaded, so the branch totals leave them out.', { id: 'temp-hours-failed' });
    });
    return () => { cancelled = true; };
  }, [currentWeekStart && format(currentWeekStart, 'yyyy-MM-dd'), format(currentMonth, 'yyyy-MM'), tempVersion]);

  // Monthly temporary-staff consolidation - sums temp entries strictly within
  // the 21st-20th payroll period, bucketed per (branch -> temp -> week).
  useEffect(() => {
    let cancelled = false;
    setTempMonth('loading');
    (async () => {
      try {
        const payroll = getPayrollPeriod(currentMonth);
        const startStr = format(payroll.start, 'yyyy-MM-dd');
        const endStr = format(payroll.end, 'yyyy-MM-dd');
        const entries = await fetchAllPages((from, to) =>
          supabase
            .from('temporary_timesheet_entries')
            .select('temporary_employee_id, branch_id, entry_date, actual_hours, week_start_date')
            .gte('entry_date', startStr)
            .lte('entry_date', endStr)
            .order('id')
            .range(from, to)
        );


        const tempIds = Array.from(new Set((entries || []).map((e: any) => e.temporary_employee_id)));
        if (cancelled) return;
        if (tempIds.length === 0) { setMonthlyTempByBranch({}); setTempMonth('ready'); return; }

        const temps: any[] = await fetchInBatches(tempIds, ids => fetchAllPages((from, to) => supabase
            .from('temporary_employees')
            .select('id, first_name, last_name, start_date, end_date, branch_id, organization_id, source_name, source_branch_id, branch:branches!temporary_employees_branch_id_fkey(name), source_branch:branches!temporary_employees_source_branch_id_fkey(name)')
            .in('id', ids)
            .order('id')
            .range(from, to)));
        if (cancelled) return;

        const tempById: Record<string, any> = {};
        (temps || []).forEach((t: any) => { tempById[t.id] = t; });

        const grouped: Record<string, Array<{ id: string; name: string; source: string | null; weeklyHours: number[]; totalHours: number; }>> = {};
        const tempRows: Record<string, { id: string; branchName: string; name: string; source: string | null; weeklyHours: number[]; totalHours: number; }> = {};
        const bestTempEntryByIdentityDate = new Map<string, { id: string; temp: any; entry: any; branchName: string; name: string; source: string | null; hours: number }>();

        (entries || []).forEach((e: any) => {
          const t = tempById[e.temporary_employee_id];
          if (!t) return;
          if (t.start_date && e.entry_date < t.start_date) return;
          if (t.end_date && e.entry_date > t.end_date) return;
          // Apply same scope filters as the consolidation
          if (scopedBranchIds.length > 0 && !scopedBranchIds.includes(t.branch_id)) return;
          if (canViewFilters && filterMode === 'organization' && selectedOrg && t.organization_id !== selectedOrg) return;
          if (canViewFilters && filterMode === 'branch' && selectedBranch && t.branch_id !== selectedBranch) return;

          const branchName = t.branch?.name || '-';
          // Find week index by entry_date (the date the work happened)
          const dd = parseLocalDate(e.entry_date);
          const wIdx = monthWeeks.findIndex(w => {
            const wEnd = endOfWeek(w, { weekStartsOn: 1 });
            return dd >= w && dd <= wEnd;
          });
          if (wIdx < 0) return;
          const name = `${t.first_name || ''} ${t.last_name || ''}`.trim().toUpperCase();
          const source = t.source_branch?.name ? `from ${t.source_branch.name}` : (t.source_name ? `from ${t.source_name}` : null);
          const h = calculateTemporaryEntryHours(e);
          const identity = `${t.branch_id || branchName}|${name}|${t.source_branch_id || ''}|${String(t.source_name || '').trim().toUpperCase()}`;
          const key = `${identity}|${e.entry_date}`;
          const existing = bestTempEntryByIdentityDate.get(key);
          if (!existing || h > existing.hours) {
            bestTempEntryByIdentityDate.set(key, { id: t.id, temp: t, entry: e, branchName, name, source, hours: h });
          }
        });

        // Merge duplicate legacy engagements by person/source, but de-duplicate
        // per date so legitimate shifts spread across old records are retained.
        bestTempEntryByIdentityDate.forEach(({ id, temp, entry, branchName, name, source, hours }) => {
          const identity = `${temp.branch_id || branchName}|${name}|${temp.source_branch_id || ''}|${String(temp.source_name || '').trim().toUpperCase()}`;
          const row = (tempRows[identity] ||= {
            id, branchName, name, source, weeklyHours: monthWeeks.map(() => 0), totalHours: 0,
          });
          const date = parseLocalDate(entry.entry_date);
          const weekIndex = monthWeeks.findIndex(w => date >= w && date <= endOfWeek(w, { weekStartsOn: 1 }));
          if (weekIndex < 0) return;
          row.weeklyHours[weekIndex] += hours;
          row.totalHours += hours;
          if (!row.source && source) row.source = source;
        });
        Object.values(tempRows).forEach(r => {
          (grouped[r.branchName] ||= []).push({
            id: r.id, name: r.name, source: r.source, weeklyHours: r.weeklyHours, totalHours: r.totalHours,
          });
        });
        setMonthlyTempByBranch(grouped);
        setTempMonth('ready');
      } catch (err) {
        console.error('Monthly temp consolidation failed', err);
        if (!cancelled) setTempMonth('failed');
      }
    })();
    return () => { cancelled = true; };
  }, [currentMonth, monthWeeks, canViewFilters, filterMode, selectedOrg, selectedBranch, scopedBranchIds, tempVersion]);


  // Determine the branch in scope for the lock check
  const lockBranchId = user?.role === 'manager' ? user?.branchId || null : (selectedBranch || null);
  const canBypassLock = user?.role === 'super_admin';
  const editingDisabled = isMonthLocked && !canBypassLock;

  // All locked branches are read, so sheets of a locked branch are read-only in the All Company and organisation views too
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const monthStartStr = format(getPayrollPeriod(currentMonth).start, 'yyyy-MM-dd');
      const nextStartStr = format(getPayrollPeriod(addMonths(currentMonth, 1)).start, 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('timesheet_month_locks')
        .select('branch_id, month_start')
        .in('month_start', [monthStartStr, nextStartStr]);
      if (cancelled) return;
      // The database refuses changes to a locked month either way; this only decides what the screen offers
      if (error) toast.error('Could not check whether this month is locked.', { id: 'lock-check-failed' });
      const keys = new Set((data || []).map((row: { branch_id: string; month_start: string }) => `${row.branch_id}|${String(row.month_start).slice(0, 10)}`));
      setLockedKeys(keys);
      setIsMonthLocked(!!lockBranchId && keys.has(`${lockBranchId}|${monthStartStr}`));
    })();
    return () => { cancelled = true; };
  }, [lockBranchId, currentMonth, lockVersion]);

  /** True when this sheet's branch and payroll month are locked (Super Admins may still edit). */
  const sheetLocked = useCallback((ts?: { branch_id?: string | null; week_start_date?: string | null } | null) => {
    if (canBypassLock) return false;
    if (editingDisabled) return true;
    if (!ts?.branch_id || !ts.week_start_date) return false;
    return lockedKeys.has(`${ts.branch_id}|${lockMonthOfWeek(ts.week_start_date)}`);
  }, [canBypassLock, editingDisabled, lockedKeys]);
  /** Same for a branch in the payroll month on screen (temporary staff). */
  const branchLocked = useCallback((branchId?: string | null) => {
    if (canBypassLock) return false;
    if (editingDisabled) return true;
    return !!branchId && lockedKeys.has(`${branchId}|${format(getPayrollPeriod(currentMonth).start, 'yyyy-MM-dd')}`);
  }, [canBypassLock, editingDisabled, lockedKeys, currentMonth]);

  const fetchOrganizationsAndBranches = async () => {
    const [orgsRes, branchesRes] = await Promise.all([
      supabase.from('organizations').select('id, name').order('name'),
      supabase.from('branches').select('id, name, organization_id').order('name')
    ]);
    if (orgsRes.error || branchesRes.error) toast.error('The organization and branch lists could not be loaded. Please refresh the page.', { id: 'branch-list-failed' });
    if (!orgsRes.error) setOrganizations(orgsRes.data || []);
    if (!branchesRes.error) setBranches(branchesRes.data || []);
  };

  // Back on the current payroll month, open this week rather than Week 1
  const goToMonth = (month: Date) => {
    setCurrentMonth(month);
    setSelectedWeekIndex(getCurrentPayrollWeekIndex(getPayrollWeeks(month)));
  };

  // Each load gets a number; a reply from an older load (e.g. the user clicked
  // through several weeks quickly) is ignored instead of overwriting the newer week.
  const weekLoadSeq = useRef(0);
  const monthLoadSeq = useRef(0);
  // Sheets saved while a load was still running: that load may carry their old times, so they are read again after it
  const loadsRunning = useRef(0);
  const changedWhileLoading = useRef(new Set<string>());

  const fetchData = async (opts?: { weekOnly?: boolean }) => {
    const { weekStart: currentWeekStart, month: currentMonth, filter } = onScreen.current;
    let weekDone = false;
    loadsRunning.current += 1;
    setLoading(true);
    setWeekFailed(false);
    const weekSeq = ++weekLoadSeq.current;
    const monthSeq = opts?.weekOnly ? monthLoadSeq.current : ++monthLoadSeq.current;
    if (!opts?.weekOnly) { setMonthLoading(true); setMonthFailed(false); }
    try {
      const weekStartStr = format(currentWeekStart, 'yyyy-MM-dd');
      const payroll = getPayrollPeriod(currentMonth);

      const employeesData = await fetchAllPages((from, to) => {
        let query = supabase
          .from('employees')
          .select('id, first_name, last_name, organization_id, branch_id, status, branch:branches(name)')
          .in('status', ['active', 'onboarding', 'on_leave', 'awaiting_approval', 'awaiting_signature'])
          .order('first_name')
          .order('id');
        if (user?.role === 'manager' && user.branchId) query = query.eq('branch_id', user.branchId);
        if (user?.role === 'hr' && scopedBranchIds.length > 0) query = query.in('branch_id', scopedBranchIds);
        if (filter.branchId) query = query.eq('branch_id', filter.branchId);
        if (filter.orgId) query = query.eq('organization_id', filter.orgId);
        return query.range(from, to);
      });

      // Sheets of the chosen branch, plus sheets of its current staff kept at a branch they moved from
      const branchStaffIds = filter.branchId ? (employeesData || []).map((e: any) => e.id) : [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const applySheetFilter = (query: any): any => {
        if (filter.branchId) {
          return branchStaffIds.length > 0 && branchStaffIds.length <= 150
            ? query.or(`branch_id.eq.${filter.branchId},employee_id.in.(${branchStaffIds.join(',')})`)
            : query.eq('branch_id', filter.branchId);
        }
        if (filter.orgId) return query.eq('organization_id', filter.orgId);
        return query;
      };

      // A newer week load has started: drop this week's results, but a full load still goes on to the month data
      const weekIsCurrent = () => weekSeq === weekLoadSeq.current;
      if (!weekIsCurrent() && opts?.weekOnly) return;
      if (weekIsCurrent()) setEmployees(employeesData || []);


      const weekTimesheetsData = await fetchAllPages((from, to) => {
        let query = supabase
          .from('timesheets')
          .select(SHEET_SELECT)
          .eq('week_start_date', weekStartStr)
          .order('id');
        if (user?.role === 'manager' && user.branchId) query = query.eq('branch_id', user.branchId);
        if (user?.role === 'hr' && scopedBranchIds.length > 0) query = query.in('branch_id', scopedBranchIds);
        query = applySheetFilter(query);
        return query.range(from, to);
      });

      // One request per 100 timesheets (was one request per person)
      const weekEntryBatches = await Promise.all(
        chunkValues((weekTimesheetsData || []).map((ts: any) => ts.id)).map(ids =>
          fetchAllPages((from, to) =>
            supabase
              .from('timesheet_entries')
              .select('*')
              .in('timesheet_id', ids)
              .order('entry_date')
              .order('id')
              .range(from, to)
          )
        )
      );
      const weekEntriesByTs = new Map<string, any[]>();
      weekEntryBatches.flat().forEach((e: any) => {
        const arr = weekEntriesByTs.get(e.timesheet_id) || [];
        arr.push(e);
        weekEntriesByTs.set(e.timesheet_id, arr);
      });
      const timesheetsWithEntries = (weekTimesheetsData || []).map((ts: any) => ({
        ...ts,
        entries: weekEntriesByTs.get(ts.id) || [],
      }));
      weekDone = true;
      if (weekIsCurrent()) {
        setTimesheets(timesheetsWithEntries);
        // The week is ready: show it now, the month-wide data below can follow.
        setLoading(false);
      }
      if (opts?.weekOnly) return;


      // Use Monday of the week containing the payroll start so partial first
      // week (e.g. Sat 21 / Sun 22 with Mon-start 16) is included.
      const monthRangeStart = startOfWeek(payroll.start, { weekStartsOn: 1 });

      // NOTE: PostgREST caps every response at 1000 rows regardless of .limit(),
      // so all month-wide reads MUST be paginated with .range(). Without this the
      // monthly consolidation silently loses entries and shows wrong week totals.



      const monthTimesheetsRequest = fetchAllPages((from, to) => {
        let query = supabase
          .from('timesheets')
          .select(SHEET_SELECT)
          .gte('week_start_date', format(monthRangeStart, 'yyyy-MM-dd'))
          .lte('week_start_date', format(payroll.end, 'yyyy-MM-dd'))
          .order('id');
        if (user?.role === 'manager' && user.branchId) query = query.eq('branch_id', user.branchId);
        if (user?.role === 'hr' && scopedBranchIds.length > 0) query = query.in('branch_id', scopedBranchIds);
        query = applySheetFilter(query);
        return query.range(from, to);
      });
      // Only the ids: the rows themselves come with their timesheets below. Asking for every entry together with
      // its timesheet, employee and branch was the slowest request on this page and the one that timed out.
      // With a branch or organisation picked, only that part's entries are asked for.
      const datedIdsRequest = fetchAllPages<{ id: string; timesheet_id: string }>((from, to) => {
        // A store or a branch-limited HR login asks only for its own branches: without this the database had to check
        // every branch's days for the month before answering
        const ownBranches = user?.role === 'manager' && user.branchId ? [user.branchId]
          : user?.role === 'hr' ? scopedBranchIds : [];
        const scoped = filter.branchId || filter.orgId || ownBranches.length > 0;
        let query: any = supabase
          .from('timesheet_entries')
          .select(scoped ? 'id, timesheet_id, sheet:timesheets!inner(branch_id, organization_id)' : 'id, timesheet_id')
          .gte('entry_date', format(payroll.start, 'yyyy-MM-dd'))
          .lte('entry_date', format(payroll.end, 'yyyy-MM-dd'));
        if (filter.branchId) query = query.eq('sheet.branch_id', filter.branchId);
        if (filter.orgId) query = query.eq('sheet.organization_id', filter.orgId);
        if (ownBranches.length > 0) query = query.in('sheet.branch_id', ownBranches);
        return query.order('id').range(from, to);
      });
      const [monthTimesheetsData, datedIds] = await Promise.all([monthTimesheetsRequest, datedIdsRequest]);

      // Fetch entries for ALL month timesheets so partial weeks (week 1 starting
      // before 21st, week 6 extending past 20th) can be summed by date.
      // Also fetch entries directly by entry_date. This is the important safety
      // net: if a legacy/edited parent timesheet has the wrong week_start_date,
      // the monthly view still uses the actual dated entry that weekly shows.
      const monthTsList = monthTimesheetsData || [];
      const monthTsIds = monthTsList.map((t: any) => t.id);
      const monthTsMap = new Map<string, any>();
      monthTsList.forEach((t: any) => monthTsMap.set(t.id, { ...t, entries: [] }));

      const addEntryToMonthTimesheet = (timesheetId: string, entry: any, parent?: any) => {
        if (!timesheetId) return;
        if (!monthTsMap.has(timesheetId) && parent) {
          monthTsMap.set(timesheetId, { ...parent, entries: [] });
        }
        const target = monthTsMap.get(timesheetId);
        if (!target) return;
        if (!target.entries.some((existing: any) => existing.id === entry.id)) {
          target.entries.push(entry);
        }
      };

      if (monthTsIds.length) {
        // Batches in parallel; they come back in order, so entries are added in the same order as before
        const monthEntries = await fetchInBatches(monthTsIds, idChunk =>
          fetchAllPages((from, to) =>
            supabase
              .from('timesheet_entries')
              .select('*')
              .in('timesheet_id', idChunk)
              .order('id')
              .range(from, to)
          )
        );
        monthEntries.forEach((e: any) => addEntryToMonthTimesheet(e.timesheet_id, e));
      }

      // Entries dated in this month whose timesheet is not in the list above
      const otherSheetIds = Array.from(new Set(datedIds.map(e => e.timesheet_id).filter(id => id && !monthTsMap.has(id))));
      if (otherSheetIds.length) {
        const [otherSheets, otherEntries] = await Promise.all([
          fetchInBatches(otherSheetIds, ids => fetchAllPages((from, to) => supabase
            .from('timesheets')
            .select(SHEET_SELECT)
            .in('id', ids)
            .order('id')
            .range(from, to))),
          fetchInBatches(otherSheetIds, ids => fetchAllPages((from, to) => supabase
            .from('timesheet_entries')
            .select('*')
            .in('timesheet_id', ids)
            .gte('entry_date', format(payroll.start, 'yyyy-MM-dd'))
            .lte('entry_date', format(payroll.end, 'yyyy-MM-dd'))
            .order('id')
            .range(from, to))),
        ]);
        const sheetById = new Map(otherSheets.map((sheet: any) => [sheet.id, sheet]));
        // Same order as the list of dated entries
        otherEntries.sort((a: any, b: any) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        otherEntries.forEach((entry: any) => {
          const sheet = sheetById.get(entry.timesheet_id);
          if (sheet) addEntryToMonthTimesheet(entry.timesheet_id, entry, sheet);
        });
      }


      const monthTsWithEntries = Array.from(monthTsMap.values()).map((t: any) => ({
        ...t,
        entries: [...(t.entries || [])].sort((a: any, b: any) => String(a.entry_date).localeCompare(String(b.entry_date))),
      }));

      if (monthSeq !== monthLoadSeq.current) return;
      setAllMonthTimesheets(monthTsWithEntries);
      setMonthLoading(false);

      // Weekly ADJ+/- is already settled and paid within each month's weekly timesheet;
      // do not roll over into next month's (+/-) LAST MONTH column to prevent double-counting.
      setLastMonthAdjustment({});

    } catch (error) {
      console.error('Error fetching data:', error);
      // Say so in the table itself: the rows of the previous week must not stay on screen under this week's dates
      if (!weekDone && weekSeq === weekLoadSeq.current) {
        setTimesheets([]);
        setWeekFailed(true);
      }
      if (!opts?.weekOnly && monthSeq === monthLoadSeq.current) {
        setAllMonthTimesheets([]);
        setMonthFailed(true);
      }
    } finally {
      if (weekSeq === weekLoadSeq.current) setLoading(false);
      if (!opts?.weekOnly && monthSeq === monthLoadSeq.current) setMonthLoading(false);
      loadsRunning.current -= 1;
      if (loadsRunning.current === 0 && changedWhileLoading.current.size > 0) {
        const changed = Array.from(changedWhileLoading.current);
        changedWhileLoading.current.clear();
        void refreshSheets(changed);
      }
    }
  };

  // Everything on this tab again: hours, names, targets, locks and temporary staff
  const refreshAll = () => {
    void fetchData();
    void fetchOrganizationsAndBranches();
    setLockVersion(v => v + 1);
    setTempVersion(v => v + 1);
    setFullViewVersion(v => v + 1);
    setTargetsVersion(v => v + 1);
  };

  // Back after more than 5 minutes away: others may have changed the hours. Never while something is being edited.
  const refreshOnReturn = useRef(() => {});
  refreshOnReturn.current = () => {
    const editing = showEditPanel || Object.values(inlineEditing).some(days => Object.keys(days || {}).length > 0)
      || !!document.querySelector('[role="dialog"], [role="alertdialog"], [data-temp-cell]');
    if (!editing && loadsRunning.current === 0) refreshAll();
  };
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 5 * 60 * 1000) refreshOnReturn.current();
      hiddenAt = 0;
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // After a save, approval, delete or create: reload only those sheets instead of the whole month for everyone.
  const refreshSheets = async (ids: string[]) => {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (unique.length === 0) return;
    if (loadsRunning.current > 0) unique.forEach(id => changedWhileLoading.current.add(id));
    try {
      const [sheets, sheetEntries] = await Promise.all([
        fetchInBatches(unique, chunk => fetchAllPages((from, to) => supabase
          .from('timesheets').select(SHEET_SELECT).in('id', chunk).order('id').range(from, to))),
        fetchInBatches(unique, chunk => fetchAllPages((from, to) => supabase
          .from('timesheet_entries').select('*').in('timesheet_id', chunk).order('entry_date').order('id').range(from, to))),
      ]);
      const entriesBySheet = new Map<string, any[]>();
      sheetEntries.forEach((e: any) => {
        const list = entriesBySheet.get(e.timesheet_id) || [];
        list.push(e);
        entriesBySheet.set(e.timesheet_id, list);
      });
      const fresh = new Map<string, Timesheet>(sheets.map((s: any) => [s.id, { ...s, entries: entriesBySheet.get(s.id) || [] }]));
      const { weekStart, month } = onScreen.current;
      const weekStr = format(weekStart, 'yyyy-MM-dd');
      const payroll = getPayrollPeriod(month);
      const monthFrom = format(startOfWeek(payroll.start, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const monthTo = format(payroll.end, 'yyyy-MM-dd');
      // Replace sheets in place (a sheet already listed stays listed), drop deleted ones, add new ones that belong on screen
      const merge = (prev: Timesheet[], belongs: (s: Timesheet) => boolean) => {
        const seen = new Set<string>();
        const next: Timesheet[] = [];
        prev.forEach(s => {
          if (!unique.includes(s.id)) { next.push(s); return; }
          seen.add(s.id);
          const updated = fresh.get(s.id);
          if (updated) next.push(updated);
        });
        fresh.forEach((s, id) => { if (!seen.has(id) && belongs(s)) next.push(s); });
        return next;
      };
      setTimesheets(prev => merge(prev, s => s.week_start_date === weekStr));
      setAllMonthTimesheets(prev => merge(prev, s => s.week_start_date >= monthFrom && s.week_start_date <= monthTo));
    } catch (error) {
      console.warn('Changed timesheets could not be reloaded on their own, reloading the month:', error);
      fetchData();
    }
  };

  const createTimesheetForEmployee = async (employee: Employee): Promise<string | null> => {
    // A transferred person may still have an empty sheet for this week at the branch they left: move it instead of
    // making a second one (the database allows one sheet per person per week).
    const leftBehind = timesheets.find(t => t.employee_id === employee.id);
    if (leftBehind) {
      if (timesheetHasRecordedTime(leftBehind) || leftBehind.branch_id === employee.branch_id) {
        toast.error(`${employee.first_name} already has a timesheet this week at ${getTimesheetBranchName(leftBehind)}. Edit that one.`);
        return null;
      }
      try {
        await updateRecord('timesheets', leftBehind.id, { branch_id: employee.branch_id, organization_id: employee.organization_id });
        return leftBehind.id;
      } catch (error) {
        toast.error(changeErrorMessage(error, `${employee.first_name}'s empty timesheet at their old branch could not be moved.`));
        return null;
      }
    }
    try {
      const { data: timesheet, error } = await supabase
        .from('timesheets')
        .insert({
          employee_id: employee.id,
          organization_id: employee.organization_id,
          branch_id: employee.branch_id,
          week_start_date: format(currentWeekStart, 'yyyy-MM-dd'),
          week_end_date: format(weekEnd, 'yyyy-MM-dd'),
          status: 'draft',
          created_by: user?.id
        })
        .select()
        .single();

      if (error?.code === '23505') {
        // A sheet this login cannot see, usually at the branch the person moved from
        throw new Error(`${employee.first_name} already has a timesheet this week at another branch (they may have moved branch). Ask HR or a Super Admin to move it to this branch.`);
      }
      if (error) throw error;

      const entryInserts = weekDays.map((day, idx) => ({
        timesheet_id: timesheet.id,
        entry_date: format(day, 'yyyy-MM-dd'),
        day_of_week: DAYS_OF_WEEK[idx],
        entry_type: 'work',
        actual_hours: 0,
        holiday_hours: 0,
        sick_hours: 0,
        adjustment_hours: 0,
        break_duration_minutes: 0
      }));

      const { error: daysError } = await supabase.from('timesheet_entries').insert(entryInserts);
      if (daysError) {
        toast.error(`The timesheet for ${employee.first_name} was created without its days. Open it with the pencil button to add them.`);
      }
      return timesheet.id as string;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create timesheet';
      toast.error(message);
      return null;
    }
  };

  const [creatingAll, setCreatingAll] = useState(false);
  
  const createAllTimesheets = async () => {
    // Same list as the button's count: people with no sheet here, including those whose only sheet is an empty one
    // left at a branch they moved from (that one is moved over instead of creating a duplicate)
    if (employeesWithoutTimesheet.length === 0) {
      toast.info('All employees already have timesheets for this week');
      return;
    }
    const weekStartStr = format(currentWeekStart, 'yyyy-MM-dd');
    const toCreate = employeesWithoutTimesheet.filter(emp => !sheetLocked({ branch_id: emp.branch_id, week_start_date: weekStartStr }));
    const locked = employeesWithoutTimesheet.length - toCreate.length;
    if (toCreate.length === 0) {
      toast.error('This payroll period is locked.');
      return;
    }
    if (locked > 0) toast.info(`${locked} left out: their branch is locked for this payroll month.`);
    setCreatingAll(true);
    const created: string[] = [];
    for (const emp of toCreate) {
      const id = await createTimesheetForEmployee(emp);
      if (id) created.push(id);
    }
    if (created.length === toCreate.length) toast.success(`Created ${created.length} timesheets`);
    else toast.warning(`Created ${created.length} of ${toCreate.length} timesheets. The others are explained above.`);
    setCreatingAll(false);
    setFullViewVersion(v => v + 1);
    await refreshSheets(created);
  };

  // The seven days of one sheet. Days that were never created (the connection dropped while the sheet was being
  // made) are added empty, otherwise those days could not be filled in at all.
  const loadEditorEntries = async (timesheet: Timesheet): Promise<TimesheetEntry[]> => {
    const read = async () => {
      const { data, error } = await supabase
        .from('timesheet_entries')
        .select('*')
        .eq('timesheet_id', timesheet.id)
        .order('entry_date');
      if (error) throw error;
      return (data || []) as TimesheetEntry[];
    };
    const rows = await read();
    const start = parseLocalDate(timesheet.week_start_date);
    if (sheetLocked(timesheet) || timesheet.status === 'approved' || start.getDay() !== 1) return rows;
    const present = new Set(rows.map(r => r.entry_date));
    const missing = eachDayOfInterval({ start, end: endOfWeek(start, { weekStartsOn: 1 }) })
      .map((day, idx) => ({
        timesheet_id: timesheet.id,
        entry_date: format(day, 'yyyy-MM-dd'),
        day_of_week: DAYS_OF_WEEK[idx],
        entry_type: 'work',
        actual_hours: 0,
        holiday_hours: 0,
        sick_hours: 0,
        adjustment_hours: 0,
        break_duration_minutes: 0
      }))
      .filter(day => !present.has(day.entry_date));
    if (missing.length === 0) return rows;
    const { error } = await supabase.from('timesheet_entries').insert(missing);
    if (error) { console.warn('Missing days could not be added:', error); return rows; }
    return read();
  };

  // Each day of the open edit panel as it was when the panel opened
  const editorOriginal = useRef<Map<string, string>>(new Map());

  const editorLoadFailed = (error: unknown) => {
    console.error('Timesheet could not be opened:', error);
    toast.error('The timesheet could not be loaded. Check the connection and try again.');
  };

  const openTimesheetEditor = async (timesheet: Timesheet) => {
    checkStore2FA(async () => {
      let rows: TimesheetEntry[];
      try {
        rows = await loadEditorEntries(timesheet);
      } catch (error) {
        editorLoadFailed(error);
        return;
      }
      setSelectedTimesheet(timesheet);
      setEntries(rows);
      editorOriginal.current = new Map(rows.map(r => [r.id as string, editorSignature(r)]));
      setInlineEditing({}); // an open grid edit would be drawn over the saved times
      setShowEditPanel(true);
    });
  };

  // Open timesheet editor for a specific employee and week (for monthly view)
  const openingWeek = useRef(false);
  const openTimesheetEditorForWeek = async (employeeId: string, weekIdx: number, targetBranchName?: string) => {
    checkStore2FA(async () => {
      if (openingWeek.current) return; // a double click must not start the same timesheet twice
      openingWeek.current = true;
      try { await openWeekEditor(employeeId, weekIdx, targetBranchName); } finally { openingWeek.current = false; }
    });
  };

  const openWeekEditor = async (employeeId: string, weekIdx: number, targetBranchName?: string) => {
      setSelectedWeekIndex(weekIdx);
      const weekStart = monthWeeks[weekIdx];
      if (!weekStart) return;

      const weekStartStr = format(weekStart, 'yyyy-MM-dd');
      const wkEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
      const employee = employees.find(e => e.id === employeeId);
      const employeeKey = employee ? getEmployeeMonthlyKey(employee) : '';
      
      // Find an existing sheet by exact employee/week first, then by same
      // employee-name+branch with entries inside the requested week. This avoids
      // creating duplicate sheets when legacy rows were made from a different
      // week context but contain the correct dated entries.
      const existingTimesheet = allMonthTimesheets.find(ts =>
        ts.employee_id === employeeId &&
        ts.week_start_date === weekStartStr &&
        (!targetBranchName || getTimesheetBranchName(ts) === targetBranchName)
      )
        || allMonthTimesheets.find(ts => {
          if (targetBranchName && getTimesheetBranchName(ts) !== targetBranchName) return false;
          const sameEmployee = ts.employee_id === employeeId || (!!employeeKey && getEmployeeMonthlyKey(ts.employee) === employeeKey);
          if (!sameEmployee) return false;
          return (ts.entries || []).some(e => {
            const dd = parseLocalDate(e.entry_date);
            return dd >= weekStart && dd <= wkEnd;
          });
        });

      if (existingTimesheet) {
        // Open existing timesheet
        let rows: TimesheetEntry[];
        try {
          rows = await loadEditorEntries(existingTimesheet);
        } catch (error) {
          editorLoadFailed(error);
          return;
        }
        setSelectedTimesheet(existingTimesheet);
        setEntries(rows);
        editorOriginal.current = new Map(rows.map(r => [r.id as string, editorSignature(r)]));
        setInlineEditing({});
        setShowEditPanel(true);
      } else {
        // Create timesheet for this week
        if (!employee) {
          toast.error('Nothing was recorded for this week, and a new timesheet cannot be started for someone who has left or moved to another branch.');
          return;
        }
        if (sheetLocked({ branch_id: employee.branch_id, week_start_date: weekStartStr })) {
          toast.error('This payroll period is locked for this branch, so a new timesheet cannot be started.');
          return;
        }
        // One sheet per person per week: they may already have one at another branch
        const elsewhere = allMonthTimesheets.find(ts => ts.employee_id === employeeId && ts.week_start_date === weekStartStr);
        if (elsewhere) {
          if (timesheetHasRecordedTime(elsewhere) || elsewhere.branch_id === employee.branch_id) {
            toast.error(`${employee.first_name} already has a timesheet this week at ${getTimesheetBranchName(elsewhere)}. Edit that one.`);
            return;
          }
          try {
            await updateRecord('timesheets', elsewhere.id, { branch_id: employee.branch_id, organization_id: employee.organization_id });
            const moved: Timesheet = { ...elsewhere, branch_id: employee.branch_id, organization_id: employee.organization_id, branch: employee.branch };
            const rows = await loadEditorEntries(moved);
            setSelectedTimesheet(moved);
            setEntries(rows);
            editorOriginal.current = new Map(rows.map(r => [r.id as string, editorSignature(r)]));
            setInlineEditing({});
            setShowEditPanel(true);
            void refreshSheets([moved.id]);
          } catch (error) {
            toast.error(changeErrorMessage(error, `${employee.first_name}'s empty timesheet at their old branch could not be moved.`));
          }
          return;
        }

        const wkDays = eachDayOfInterval({ start: weekStart, end: wkEnd });

        try {
          const { data: timesheet, error } = await supabase
            .from('timesheets')
            .insert({
              employee_id: employee.id,
              organization_id: employee.organization_id,
              branch_id: employee.branch_id,
              week_start_date: weekStartStr,
              week_end_date: format(wkEnd, 'yyyy-MM-dd'),
              status: 'draft',
              created_by: user?.id
            })
            .select()
            .single();

          if (error?.code === '23505') throw new Error(`${employee.first_name} already has a timesheet for this week at another branch (they may have moved branch). Ask HR or a Super Admin to move it.`);
          if (error) throw error;

          const entryInserts = wkDays.map((day, idx) => ({
            timesheet_id: timesheet.id,
            entry_date: format(day, 'yyyy-MM-dd'),
            day_of_week: DAYS_OF_WEEK[idx],
            entry_type: 'work',
            actual_hours: 0,
            holiday_hours: 0,
            sick_hours: 0,
            adjustment_hours: 0,
            break_duration_minutes: 0
          }));

          // If this fails, loading the sheet below adds the days
          const { error: daysError } = await supabase.from('timesheet_entries').insert(entryInserts);
          if (daysError) console.warn('Timesheet days could not be created:', daysError);

          const newSheet = { ...timesheet, employee } as Timesheet;
          const newEntries = await loadEditorEntries(newSheet);

          setSelectedTimesheet(newSheet);
          setEntries(newEntries);
          editorOriginal.current = new Map(newEntries.map(r => [r.id as string, editorSignature(r)]));
          setShowEditPanel(true);
          void refreshSheets([timesheet.id]);
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to create timesheet';
          toast.error(message);
        }
      }
  };

  const updateEntry = (index: number, field: keyof TimesheetEntry, value: string | number | null) => {
    if (!isDateStringInPayrollPeriod(entries[index]?.entry_date, currentMonth)) {
      toast.error('This date is outside the selected 21st-20th payroll period.');
      return;
    }
    // Built from the latest list (not the one this render saw), so two quick changes to the same
    // day (start then end) can never undo each other.
    setEntries(current => {
    const updated = [...current];
    const entry = { ...updated[index] };
    
    switch (field) {
      case 'shift_start_time':
      case 'shift_end_time':
      case 'day_of_week':
      case 'entry_date':
      case 'entry_type':
      case 'notes':
        entry[field] = value as string;
        break;
      case 'break_duration_minutes':
      case 'actual_hours':
      case 'holiday_hours':
      case 'sick_hours':
      case 'adjustment_hours':
        entry[field] = value as number;
        break;
    }
    
    updated[index] = entry;
    
    if ((field === 'shift_start_time' || field === 'shift_end_time' || field === 'break_duration_minutes') 
        && updated[index].shift_start_time && updated[index].shift_end_time) {
      const start = updated[index].shift_start_time!;
      const end = updated[index].shift_end_time!;
      const breakMins = updated[index].break_duration_minutes || 0;
      updated[index].actual_hours = calculateShiftHours(start, end, breakMins);
    }
    return updated;
    });
  };

  const saveTimesheet = async () => {
    if (!selectedTimesheet) return;
    if (sheetLocked(selectedTimesheet)) { toast.error('This payroll period is locked.'); return; }
    setSaving(true);
    let savedDays = 0;
    try {
      // Only the days changed in this panel are saved, so a day someone else changed meanwhile (for example in the
      // grid) is not put back to how it was when the panel opened.
      const changed = entries.filter(e =>
        e.id && isDateStringInPayrollPeriod(e.entry_date, currentMonth) &&
        editorSignature(e) !== editorOriginal.current.get(e.id));
      if (changed.length === 0) {
        toast.info('No changes to save');
        setShowEditPanel(false);
        return;
      }

      const { data: current, error: readErr } = await supabase
        .from('timesheet_entries')
        .select(`id, ${EDITOR_FIELDS.join(', ')}`)
        .in('id', changed.map(e => e.id as string));
      if (readErr) throw new Error(`Could not check for other changes: ${readErr.message}`);
      const currentById = new Map((current || []).map((row: any) => [row.id, row]));
      const clash = changed.find(e => {
        const now = currentById.get(e.id);
        return !now || editorSignature(now) !== editorOriginal.current.get(e.id as string);
      });
      if (clash) {
        toast.error(`Someone else changed ${clash.day_of_week || clash.entry_date} on this timesheet while you had it open, so nothing was saved. Close it and open it again to see their change.`, { duration: 10000 });
        return;
      }

      for (const entry of changed) {
        const { data: saved, error: entryErr } = await supabase.from('timesheet_entries').update({
          shift_start_time: entry.shift_start_time,
          shift_end_time: entry.shift_end_time,
          break_duration_minutes: entry.break_duration_minutes,
          actual_hours: entry.actual_hours,
          holiday_hours: entry.holiday_hours,
          sick_hours: entry.sick_hours,
          adjustment_hours: entry.adjustment_hours,
          entry_type: entry.entry_type,
          notes: entry.notes
        }).eq('id', entry.id as string).select('id');
        if (entryErr) throw new Error(`Could not save ${entry.day_of_week || 'entry'}: ${entryErr.message}`);
        if (!saved || saved.length === 0) throw new Error(NOT_SAVED_LOCKED);
        editorOriginal.current.set(entry.id as string, editorSignature(entry));
        savedDays += 1;
      }
      // The week's stored totals are kept by the database from all seven days (the same as a grid edit).

      toast.success('Timesheet saved');
      setInlineEditing({});
      setShowEditPanel(false);
      await refreshSheets([selectedTimesheet.id]);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to save timesheet';
      toast.error(savedDays > 0 ? `${message} ${savedDays} day${savedDays === 1 ? ' was' : 's were'} saved before this. Press Save Changes to try the rest again.` : message);
      if (savedDays > 0) void refreshSheets([selectedTimesheet.id]); // the table must show the days that were saved
    } finally {
      setSaving(false);
    }
  };

  // Closing the panel (Cancel, the X, or a click beside it) must not throw away typed times without asking
  const closeEditPanel = () => {
    if (saving) return;
    const unsaved = !sheetLocked(selectedTimesheet)
      && entries.some(e => e.id && editorSignature(e) !== editorOriginal.current.get(e.id));
    if (unsaved && !window.confirm('Close without saving? The changes made here will be lost.')) return;
    setShowEditPanel(false);
  };

  // Removes one person's whole week. The database removes its daily entries with it.
  const deleteTimesheet = async (ts: Timesheet) => {
    if (sheetLocked(ts)) throw new Error('This payroll period is locked.');
    await deleteRecord('timesheets', ts.id);
    if (user) {
      const times = (ts.entries || [])
        .filter(e => e.shift_start_time || e.shift_end_time || e.holiday_hours || e.sick_hours)
        .map(e => `${e.entry_date || e.day_of_week}: ${e.shift_start_time || '-'} to ${e.shift_end_time || '-'}${e.holiday_hours ? `, holiday ${e.holiday_hours}h` : ''}${e.sick_hours ? `, sick ${e.sick_hours}h` : ''}`)
        .join('; ');
      await logActivity({
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        activityType: 'timesheet_deleted',
        activityCategory: 'employees',
        title: 'Timesheet deleted',
        description: `${user.name} deleted the timesheet of ${ts.employee ? `${ts.employee.first_name} ${ts.employee.last_name}` : 'an employee'} for the week of ${ts.week_start_date}. ${times || 'No times were recorded.'}`,
        organizationId: ts.organization_id || undefined,
        branchId: ts.branch_id || undefined,
      });
    }
    try {
      await supabase.rpc('calculate_holiday_balance', { p_employee_id: ts.employee_id });
    } catch { /* the balance is recalculated on the next approval */ }
    await refreshSheets([ts.id]);
  };

  const approveTimesheet = async (timesheetId: string) => {
    if (editingDisabled || sheetLocked(timesheets.find(t => t.id === timesheetId))) { toast.error('This payroll period is locked.'); return; }
    try {
      await updateRecord('timesheets', timesheetId, {
        status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: user?.id
      });

      const timesheet = timesheets.find(t => t.id === timesheetId);
      if (timesheet) {
        try {
          await supabase.rpc('calculate_holiday_balance', { p_employee_id: timesheet.employee_id });
        } catch {}
      }
      toast.success('Timesheet approved');
      await refreshSheets([timesheetId]);
    } catch (error: unknown) {
      const message = changeErrorMessage(error, 'Failed to approve timesheet');
      toast.error(message);
    }
  };

  // Back to draft, so it can be corrected and approved again (or deleted). The times are not touched.
  const undoApproval = async (ts: Timesheet) => {
    if (sheetLocked(ts)) { toast.error('This payroll period is locked.'); return; }
    try {
      await updateRecord('timesheets', ts.id, { status: 'draft', approved_at: null, approved_by: null }, { status: 'approved' });
      toast.success('Approval removed');
      await refreshSheets([ts.id]);
    } catch (error) {
      toast.error(changeErrorMessage(error, 'Failed to remove the approval'));
    }
  };

  // The grid row for a column is the entry dated that day. Matching by the weekday label alone
  // picked the wrong row on sheets whose labels and dates disagree (made during the clock-change
  // week bug), so editing one day saved over the day before. The label is only used for rows
  // that have no date.
  const entryForColumn = useCallback((ts: Timesheet, dayOfWeek: string) => {
    const idx = DAYS_OF_WEEK.indexOf(dayOfWeek);
    const date = idx >= 0 && weekDays[idx] ? format(weekDays[idx], 'yyyy-MM-dd') : null;
    return (date ? ts.entries?.find(e => e.entry_date === date) : undefined)
      || ts.entries?.find(e => !e.entry_date && e.day_of_week === dayOfWeek);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWeekStart?.getTime()]);

  // Inline time update
  // `seed` = the day's saved start and end. Opening one cell must keep the other time; starting from blank
  // made leaving the cell save the other time as empty (erasing it and setting that day's hours to 0).
  const handleInlineTimeChange = useCallback((timesheetId: string, dayOfWeek: string, field: 'start' | 'end', value: string, seed?: { start: string; end: string }) => {
    if (editingDisabled) {
      toast.error('This payroll period is locked. Contact a Super Admin to unlock.');
      return;
    }
    const mode = getTimesheetVerificationModeSync();
    if (mode === 'passcode' && isTimesheetPasscodeConfiguredSync() && !isTimesheetSessionVerified()) {
      checkStoreVerification(() => {
        setInlineEditing(prev => ({
          ...prev,
          [timesheetId]: {
            ...prev[timesheetId],
            [dayOfWeek]: {
              ...(prev[timesheetId]?.[dayOfWeek] || seed || { start: '', end: '' }),
              [field]: value
            }
          }
        }));
      });
      return;
    }
    if (mode === 'two_factor' && !isTimesheetSessionVerified()) {
      checkStoreVerification(() => {
        setInlineEditing(prev => ({
          ...prev,
          [timesheetId]: {
            ...prev[timesheetId],
            [dayOfWeek]: {
              ...(prev[timesheetId]?.[dayOfWeek] || seed || { start: '', end: '' }),
              [field]: value
            }
          }
        }));
      });
      return;
    }
    setInlineEditing(prev => ({
      ...prev,
      [timesheetId]: {
        ...prev[timesheetId],
        [dayOfWeek]: {
          ...(prev[timesheetId]?.[dayOfWeek] || seed || { start: '', end: '' }),
          [field]: value
        }
      }
    }));
  }, [editingDisabled, checkStoreVerification]);

  const saveInlineTime = useCallback(async (timesheet: Timesheet, dayOfWeek: string, opts?: { clear?: boolean; keepEditing?: boolean }) => {
    const edit = inlineEditing[timesheet.id]?.[dayOfWeek];
    const entry = entryForColumn(timesheet, dayOfWeek);
    // Close the edit boxes when nothing can be saved, instead of leaving empty boxes open
    const closeEdit = () => setInlineEditing(prev => {
      if (!prev[timesheet.id]?.[dayOfWeek]) return prev;
      const next = { ...prev, [timesheet.id]: { ...prev[timesheet.id] } };
      delete next[timesheet.id][dayOfWeek];
      return next;
    });
    if (sheetLocked(timesheet)) {
      closeEdit();
      toast.error('This payroll period is locked.');
      return;
    }
    if (!entry?.id) {
      closeEdit();
      toast.error(`No ${dayOfWeek} row on this timesheet yet. Use the edit (pencil) button for this person to add it.`);
      return;
    }
    if (!isDateStringInPayrollPeriod(entry.entry_date, currentMonth)) {
      closeEdit();
      toast.error('This date is outside the selected 21st-20th payroll period.');
      return;
    }

    let startTime: string | null;
    let endTime: string | null;

    if (opts?.clear) {
      startTime = null;
      endTime = null;
    } else {
      if (!edit) return;
      // Use edit values when present (including empty string => null), otherwise fall back to existing
      startTime = edit.start !== undefined && edit.start !== ''
        ? edit.start
        : (edit.start === '' ? null : entry.shift_start_time || null);
      endTime = edit.end !== undefined && edit.end !== ''
        ? edit.end
        : (edit.end === '' ? null : entry.shift_end_time || null);
      // Opened and left without a change: saving would set hours typed by hand (a day with no times) to 0
      const hhmm = (time: string | null | undefined) => String(time || '').slice(0, 5);
      if (hhmm(startTime) === hhmm(entry.shift_start_time) && hhmm(endTime) === hhmm(entry.shift_end_time)) {
        closeEdit();
        return;
      }
    }

    const actualHours = calculateShiftHours(startTime, endTime, entry.break_duration_minutes || 0);

    const { data: savedRows, error: inlineErr } = await supabase.from('timesheet_entries').update({
      shift_start_time: startTime,
      shift_end_time: endTime,
      actual_hours: actualHours
    }).eq('id', entry.id).select('id');
    if (inlineErr) {
      toast.error(`Could not save ${dayOfWeek}: ${inlineErr.message}`);
      return;
    }
    // The database answers a refused change with no rows instead of an error: put the saved time back on screen
    if (!savedRows || savedRows.length === 0) {
      closeEdit();
      toast.error(`${dayOfWeek}: ${NOT_SAVED_LOCKED}`, { duration: 8000 });
      return;
    }
    // A load still running may have read the old time and would put it back
    if (loadsRunning.current > 0) changedWhileLoading.current.add(timesheet.id);


    // Do NOT manually update total_worked_hours here - the database trigger
    // (update_timesheet_totals_trigger) recalculates totals from all entries
    // automatically. Manually overwriting from a possibly-stale local
    // `timesheet.entries` snapshot caused race conditions where 0.5h / 1h
    // appeared "deducted" when multiple cells were edited in quick succession.

    // Read the freshly recalculated totals from the DB so the UI reflects
    // the authoritative trigger-computed values.
    const { data: refreshed } = await supabase
      .from('timesheets')
      .select('total_worked_hours, total_holiday_hours, total_sick_hours, total_adjustment_hours')
      .eq('id', timesheet.id)
      .maybeSingle();

    // Optimistically update local timesheets state - no full refetch (prevents refresh that interrupts editing)
    const patchTs = (ts: Timesheet): Timesheet => ({
      ...ts,
      // The time is saved. If only reading the new totals failed, keep the shown ones instead of 0.
      total_worked_hours: Number(refreshed?.total_worked_hours ?? ts.total_worked_hours) || 0,
      total_holiday_hours: Number(refreshed?.total_holiday_hours ?? ts.total_holiday_hours) || 0,
      total_sick_hours: Number(refreshed?.total_sick_hours ?? ts.total_sick_hours) || 0,
      total_adjustment_hours: Number(refreshed?.total_adjustment_hours ?? ts.total_adjustment_hours) || 0,
      entries: ts.entries?.map(e =>
        e.id === entry.id
          ? { ...e, shift_start_time: startTime, shift_end_time: endTime, actual_hours: actualHours }
          : e
      ),
    });
    setTimesheets(prev => prev.map(ts => (ts.id === timesheet.id ? patchTs(ts) : ts)));
    // Also keep the month-level cache in sync so Monthly Consolidation reflects
    // inline edits immediately (without waiting for a fetchData refresh).
    setAllMonthTimesheets(prev => {
      const exists = prev.some(ts => ts.id === timesheet.id);
      if (exists) return prev.map(ts => (ts.id === timesheet.id ? patchTs(ts) : ts));
      // Insert a fresh copy derived from the weekly timesheet so it appears in monthly.
      return [...prev, patchTs(timesheet)];
    });

    if (!opts?.keepEditing) closeEdit();

    if (opts?.clear) toast.success('Shift cleared');
  }, [inlineEditing, sheetLocked, currentMonth, entryForColumn]);

  const resetInlineTime = useCallback(async (timesheet: Timesheet, dayOfWeek: string) => {
    // Clear local edit state first (copy the person's map: deleting from the old one changed earlier state)
    setInlineEditing(prev => {
      if (!prev[timesheet.id]?.[dayOfWeek]) return prev;
      const newState = { ...prev, [timesheet.id]: { ...prev[timesheet.id] } };
      delete newState[timesheet.id][dayOfWeek];
      return newState;
    });
    await saveInlineTime(timesheet, dayOfWeek, { clear: true });
  }, [saveInlineTime]);

  const filteredEmployees = useMemo(() => employees.filter(emp => {
    const matchesSearch = matchesNameSearch(`${emp.first_name} ${emp.last_name}`, searchQuery);
    if (!matchesSearch) return false;
    if (!canViewFilters) return true;
    if (filterMode === 'organization' && selectedOrg) return emp.organization_id === selectedOrg;
    if (filterMode === 'branch' && selectedBranch) return emp.branch_id === selectedBranch;
    return true;
  }), [employees, searchQuery, canViewFilters, filterMode, selectedOrg, selectedBranch]);

  // An empty sheet left at a branch the person has since been transferred away from.
  // Sheets with recorded time stay visible: they are history and are paid.
  const isEmptySheetAtOldBranch = (t: Timesheet) => {
    const empBranch = t.employee?.branch_id;
    return !!(t.branch_id && empBranch && t.branch_id !== empBranch && !timesheetHasRecordedTime(t));
  };

  const employeesWithoutTimesheet = useMemo(() => filteredEmployees.filter(
    emp => !timesheets.some(t => t.employee_id === emp.id && !isEmptySheetAtOldBranch(t))
  ), [filteredEmployees, timesheets]);

  const filteredTimesheets = useMemo(() => timesheets.filter(t => {
    const emp = t.employee;
    if (!emp) return !searchQuery.trim();
    if (hasLeft(emp) && !timesheetHasRecordedTime(t)) return false;
    if (isEmptySheetAtOldBranch(t)) return false;
    const matchesSearch = matchesNameSearch(`${emp.first_name} ${emp.last_name}`, searchQuery);
    if (!matchesSearch) return false;
    if (!canViewFilters) return true;
    if (filterMode === 'organization' && selectedOrg) return t.organization_id === selectedOrg || emp.organization_id === selectedOrg;
    if (filterMode === 'branch' && selectedBranch) return t.branch_id === selectedBranch || emp.branch_id === selectedBranch;
    return true;
  }), [timesheets, searchQuery, canViewFilters, filterMode, selectedOrg, selectedBranch]);

  const groupedTimesheets = useMemo(() => {
    // Deduplicate timesheets where the same employee (by name within a branch)
    // appears more than once for the week. Keep the row with the highest
    // total activity (worked+holiday+sick+adj). This avoids showing duplicate
    // names like "MOHAMMED ARSHAD" twice when there are duplicate employee
    // records in the database.
    const dedupMap = new Map<string, Timesheet>();
    filteredTimesheets.forEach(ts => {
      const key = getTimesheetMonthlyKey(ts);
      const existing = dedupMap.get(key);
      const tsTotal = (Number(ts.total_worked_hours) || 0) + (Number(ts.total_holiday_hours) || 0) + (Number(ts.total_sick_hours) || 0) + (Number(ts.total_adjustment_hours) || 0);
      if (!existing) {
        dedupMap.set(key, ts);
      } else {
        const exTotal = (Number(existing.total_worked_hours) || 0) + (Number(existing.total_holiday_hours) || 0) + (Number(existing.total_sick_hours) || 0) + (Number(existing.total_adjustment_hours) || 0);
        if (tsTotal > exTotal) dedupMap.set(key, ts);
      }
    });
    const dedupedTimesheets = Array.from(dedupMap.values());

    const grouped = dedupedTimesheets.reduce((acc, ts) => {
      const branchName = getTimesheetBranchName(ts);
      // Skip employees with no branch (avoids stray "Unassigned" group when
      // viewing a specific branch - e.g. WELCOME SHEPERDSBush).
      if (!branchName || branchName === 'Unassigned') return acc;
      if (!acc[branchName]) acc[branchName] = { timesheets: [], totals: { worked: 0, holiday: 0, sick: 0, adj: 0, total: 0 } };
      acc[branchName].timesheets.push(ts);
      const { worked, holiday, sick, adj } = getTsInPeriodTotals(ts, currentMonth);
      acc[branchName].totals.worked += worked;
      acc[branchName].totals.holiday += holiday;
      acc[branchName].totals.sick += sick;
      acc[branchName].totals.adj += adj;
      acc[branchName].totals.total += calculatePayableWeekTotal({ worked, holiday, sick, adjustment: adj });
      return acc;
    }, {} as Record<string, { timesheets: Timesheet[]; totals: { worked: number; holiday: number; sick: number; adj: number; total: number } }>);
    // Same name order every week (rows came back in database-id order, which changed week to week)
    const nameOf = (t: Timesheet) => `${t.employee?.first_name || ''} ${t.employee?.last_name || ''}`.trim().toUpperCase();
    Object.values(grouped).forEach(g => g.timesheets.sort((a, b) => nameOf(a).localeCompare(nameOf(b)) || String(a.id).localeCompare(String(b.id))));
    return grouped;
  }, [filteredTimesheets, currentMonth]);


  const weeklyGrandTotals = useMemo(() => {
    const totals = { worked: 0, holiday: 0, sick: 0, adj: 0 };
    filteredTimesheets.forEach(t => {
      const v = getTsInPeriodTotals(t, currentMonth);
      totals.worked += v.worked;
      totals.holiday += v.holiday;
      totals.sick += v.sick;
      totals.adj += v.adj;
    });
    return totals;
  }, [filteredTimesheets, currentMonth]);

  const monthlyConsolidation = useMemo(() => {
    const consolidation: Record<string, {
      employee: Employee;
      weeklyHours: number[];
      totalHours: number;
      lastMonthAdj: number;
      totalHrs: number;
      holidayHrs: number;
      sickHrs: number;
    }> = {};

    const ensureRow = (employee: Employee) => {
      const key = getEmployeeMonthlyKey(employee);
      if (!consolidation[key]) {
        consolidation[key] = {
          employee,
          weeklyHours: monthWeeks.map(() => 0),
          totalHours: 0,
          lastMonthAdj: lastMonthAdjustment[employee.id] || 0,
          totalHrs: 0,
          holidayHrs: 0,
          sickHrs: 0
        };
      }
      return { key, row: consolidation[key] };
    };

    filteredEmployees.forEach(emp => {
      ensureRow(emp);
    });

    // Apply same scope filters (org/branch/search) used elsewhere
    const scopedMonthTs = allMonthTimesheets.filter(ts => {
      const emp = ts.employee;
      if (!emp) return false;
      const matchesSearch = matchesNameSearch(`${emp.first_name} ${emp.last_name}`, searchQuery);
      if (!matchesSearch) return false;
      if (!canViewFilters) return true;
      if (filterMode === 'organization' && selectedOrg) return ts.organization_id === selectedOrg || emp.organization_id === selectedOrg;
      if (filterMode === 'branch' && selectedBranch) return ts.branch_id === selectedBranch || emp.branch_id === selectedBranch;
      return true;
    });

    // The dated entry is the authoritative source. Parent week_start_date can
    // be stale on legacy rows and previously pushed several weeks into Week 5.
    // Pick one best entry per employee/date so duplicate parent timesheets do
    // not double payroll, then bucket that date into its real Week 1-6 column.
    const bestEntryByRowDate = new Map<string, { rowKey: string; entry: TimesheetEntry; total: number }>();

    scopedMonthTs.forEach(ts => {
      if (!ts.employee || !getTimesheetBranchName(ts) || getTimesheetBranchName(ts) === 'Unassigned') return;
      const rowKey = getTimesheetMonthlyKey(ts);
      if (!consolidation[rowKey]) {
        consolidation[rowKey] = {
          employee: {
            ...(ts.employee as Employee),
            branch: { name: getTimesheetBranchName(ts) }
          },
          weeklyHours: monthWeeks.map(() => 0),
          totalHours: 0,
          lastMonthAdj: lastMonthAdjustment[ts.employee_id] || 0,
          totalHrs: 0,
          holidayHrs: 0,
          sickHrs: 0,
        };
      }

      (ts.entries || []).forEach(entry => {
        if (!isDateStringInPayrollPeriod(entry.entry_date, currentMonth)) return;
        const total = entryTotal(entry);
        const key = `${rowKey}|${entry.entry_date}`;
        const existing = bestEntryByRowDate.get(key);
        if (!existing || total > existing.total) bestEntryByRowDate.set(key, { rowKey, entry, total });
      });
    });

    bestEntryByRowDate.forEach(({ rowKey, entry }) => {
      const date = parseLocalDate(entry.entry_date);
      const weekIndex = monthWeeks.findIndex(week => date >= week && date <= endOfWeek(week, { weekStartsOn: 1 }));
      if (weekIndex < 0) return;
      consolidation[rowKey].weeklyHours[weekIndex] += calculateEntryWorkedHours(entry);
      consolidation[rowKey].holidayHrs += Number(entry.holiday_hours) || 0;
      consolidation[rowKey].sickHrs += Number(entry.sick_hours) || 0;
    });

    Object.values(consolidation).forEach(emp => {
      emp.totalHours = emp.weeklyHours.reduce((sum, h) => sum + h, 0);
      emp.totalHrs = emp.totalHours + emp.lastMonthAdj;
    });

    const grouped: Record<string, typeof consolidation> = {};
    Object.entries(consolidation).forEach(([rowKey, data]) => {
      if (hasLeft(data.employee) && data.totalHrs === 0 && data.holidayHrs === 0 && data.sickHrs === 0) return; // left, nothing recorded this month
      const branchName = data.employee.branch?.name;
      if (!branchName) return; // hide Unassigned
      if (!grouped[branchName]) grouped[branchName] = {};
      grouped[branchName][rowKey] = data;
    });

    return { consolidation, grouped };
  }, [filteredEmployees, allMonthTimesheets, monthWeeks, lastMonthAdjustment, currentMonth, searchQuery, canViewFilters, filterMode, selectedOrg, selectedBranch]);



  const monthlyGrandTotals = useMemo(() => {
    const values = Object.values(monthlyConsolidation.consolidation);
    const tempRows = Object.values(monthlyTempByBranch).flat();
    const tempWeekly = monthWeeks.map((_, i) => tempRows.reduce((s, t) => s + (t.weeklyHours[i] || 0), 0));
    const tempTotal = tempRows.reduce((s, t) => s + t.totalHours, 0);
    return {
      weeklyTotals: monthWeeks.map((_, i) => values.reduce((sum, v) => sum + v.weeklyHours[i], 0) + tempWeekly[i]),
      totalHours: values.reduce((sum, v) => sum + v.totalHours, 0) + tempTotal,
      totalHrs: values.reduce((sum, v) => sum + v.totalHrs, 0) + tempTotal,
      holidayHrs: values.reduce((sum, v) => sum + v.holidayHrs, 0),
      sickHrs: values.reduce((sum, v) => sum + v.sickHrs, 0)
    };
  }, [monthlyConsolidation, monthWeeks, monthlyTempByBranch]);


  const exportToExcel = async () => {
    if (!canExport) {
      toast.error('Only Super Admin, Admin, and HR can export timesheets.');
      return;
    }
    // The file is built from the month on screen: never export it half loaded
    if (monthFailed || tempMonth === 'failed') {
      toast.error('The month could not be loaded completely, so it cannot be exported. Open the Monthly tab and press Retry.');
      return;
    }
    if (monthLoading || tempMonth === 'loading') {
      toast.info('The month is still loading. Try the export again in a few seconds.');
      return;
    }
    try {
      const payroll = getPayrollPeriod(currentMonth);
      const firstWeek = monthWeeks[0];
      if (!firstWeek || monthWeeks.length === 0) {
        toast.error('There are no weeks in this payroll period to export.');
        return;
      }

      const selectedEmployees = filteredEmployees.filter(employee => employee.branch_id);
      const employeeById = new Map(selectedEmployees.map(employee => [employee.id, employee]));
      const branchNames = new Map(selectedEmployees.map(employee => [employee.branch_id, employee.branch?.name || 'Unassigned']));
      const bestEntryByEmployeeDate = new Map<string, { entry: any; activity: number }>();
      allMonthTimesheets.forEach(timesheet => {
        if (!employeeById.has(timesheet.employee_id)) return;
        (timesheet.entries || []).forEach(entry => {
          const key = `${timesheet.employee_id}|${entry.entry_date}`;
          const activity = entryTotal(entry);
          const existing = bestEntryByEmployeeDate.get(key);
          if (!existing || activity > existing.activity) bestEntryByEmployeeDate.set(key, { entry, activity });
        });
      });

      const tempRows = await fetchAllPages<any>((from, to) => supabase
        .from('temporary_employees')
        .select('id, branch_id, organization_id, first_name, last_name, start_date, end_date, source_name, source_branch_id, branch:branches!temporary_employees_branch_id_fkey(name)')
        .lte('start_date', format(payroll.end, 'yyyy-MM-dd'))
        .or(`end_date.is.null,end_date.gte.${format(payroll.start, 'yyyy-MM-dd')}`)
        .order('id').range(from, to));
      const scopedTempRows = tempRows.filter((temp: any) => {
        if (scopedBranchIds.length > 0 && !scopedBranchIds.includes(temp.branch_id)) return false;
        if (canViewFilters && filterMode === 'organization' && selectedOrg && temp.organization_id !== selectedOrg) return false;
        if (canViewFilters && filterMode === 'branch' && selectedBranch && temp.branch_id !== selectedBranch) return false;
        return true;
      });

      const tempEntriesById: Record<string, any[]> = {};
      for (const ids of chunkValues(scopedTempRows.map((temp: any) => temp.id))) {
        const tempEntries = await fetchAllPages<any>((from, to) => supabase
          .from('temporary_timesheet_entries')
          .select('temporary_employee_id, branch_id, entry_date, actual_hours, shift_start_time, shift_end_time')
          .in('temporary_employee_id', ids)
          .gte('entry_date', format(payroll.start, 'yyyy-MM-dd'))
          .lte('entry_date', format(payroll.end, 'yyyy-MM-dd'))
          .order('id').range(from, to));
        tempEntries.forEach((entry: any) => { (tempEntriesById[entry.temporary_employee_id] ||= []).push(entry); });
      }

      scopedTempRows.forEach((temp: any) => {
        if (temp.branch_id && temp.branch?.name) branchNames.set(temp.branch_id, temp.branch.name);
      });

      // Deduplicate temporary staff entries by identity and date, strictly matching monthly consolidation
      const bestTempEntryByIdentityDate = new Map<string, {
        id: string;
        temp: any;
        entry: any;
        branchName: string;
        name: string;
        source: string | null;
        hours: number;
      }>();

      scopedTempRows.forEach((temp: any) => {
        const branchName = branchNames.get(temp.branch_id) || temp.branch?.name || 'Unassigned';
        const name = `${temp.first_name || ''} ${temp.last_name || ''}`.trim().toUpperCase();
        const source = temp.source_branch?.name ? `from ${temp.source_branch.name}` : (temp.source_name ? `from ${temp.source_name}` : null);
        const identity = `${temp.branch_id || branchName}|${name}|${temp.source_branch_id || ''}|${String(temp.source_name || '').trim().toUpperCase()}`;

        const empEntries = tempEntriesById[temp.id] || [];
        empEntries.forEach((entry: any) => {
          if (temp.start_date && entry.entry_date < temp.start_date) return;
          if (temp.end_date && entry.entry_date > temp.end_date) return;
          if (entry.entry_date < format(payroll.start, 'yyyy-MM-dd') || entry.entry_date > format(payroll.end, 'yyyy-MM-dd')) return;

          const workBranchId = entry.branch_id || temp.branch_id;
          if (selectedBranch && canViewFilters && workBranchId !== selectedBranch) return;

          const workBranchName = branchNames.get(workBranchId) || temp.branch?.name || branchName;
          const key = `${identity}|${entry.entry_date}`;
          const hours = calculateTemporaryEntryHours(entry);
          const existing = bestTempEntryByIdentityDate.get(key);
          if (!existing || hours > existing.hours) {
            bestTempEntryByIdentityDate.set(key, {
              id: temp.id,
              temp,
              entry,
              branchName: workBranchName,
              name,
              source,
              hours,
            });
          }
        });
      });

      const weeks: ExcelWeekSection[] = monthWeeks.map(weekStart => {
        const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
        const branchRows: Record<string, ExcelEmployeeWeek[]> = {};
        selectedEmployees.forEach(employee => {
          const branchName = employee.branch?.name || 'Unassigned';
          if (selectedBranch && canViewFilters && employee.branch_id !== selectedBranch) return;
          const entries = Array.from({ length: 7 }, (_, dayIndex) => {
            const date = new Date(weekStart);
            date.setDate(date.getDate() + dayIndex);
            const dateKey = format(date, 'yyyy-MM-dd');
            const entry = bestEntryByEmployeeDate.get(`${employee.id}|${dateKey}`)?.entry;
            if (!entry || dateKey < format(payroll.start, 'yyyy-MM-dd') || dateKey > format(payroll.end, 'yyyy-MM-dd')) return null;
            return {
              entry_date: dateKey,
              start_time: entry.shift_start_time || null,
              end_time: entry.shift_end_time || null,
              break_minutes: Number(entry.break_duration_minutes) || 0,
              worked: calculateEntryWorkedHours(entry),
              holiday: Number(entry.holiday_hours) || 0,
              sick: Number(entry.sick_hours) || 0,
              adjustment: Number(entry.adjustment_hours) || 0,
            };
          }).filter((entry): entry is NonNullable<typeof entry> => !!entry);
          (branchRows[branchName] ||= []).push({
            id: employee.id,
            name: `${employee.first_name} ${employee.last_name}`.trim(),
            entries,
          });
        });

        // Add temporary staff for this week using deduplicated identity entries
        const tempWeekByIdentity = new Map<string, {
          id: string;
          name: string;
          branchName: string;
          sourceBranch?: string;
          entriesByDate: Map<string, ExcelShiftEntry>;
        }>();

        bestTempEntryByIdentityDate.forEach(({ id, temp, entry, branchName, name, source, hours }) => {
          if (entry.entry_date < format(weekStart, 'yyyy-MM-dd') || entry.entry_date > format(weekEnd, 'yyyy-MM-dd')) {
            return;
          }
          const identity = `${temp.branch_id || branchName}|${name}|${temp.source_branch_id || ''}|${String(temp.source_name || '').trim().toUpperCase()}`;
          let rec = tempWeekByIdentity.get(identity);
          if (!rec) {
            rec = {
              id: `temp-${id}`,
              name: `[TEMP] ${temp.first_name} ${temp.last_name || ''}`.trim(),
              branchName,
              sourceBranch: source || undefined,
              entriesByDate: new Map(),
            };
            tempWeekByIdentity.set(identity, rec);
          }
          rec.entriesByDate.set(entry.entry_date, {
            entry_date: entry.entry_date,
            start_time: entry.shift_start_time || null,
            end_time: entry.shift_end_time || null,
            break_minutes: 0,
            worked: hours,
            holiday: 0,
            sick: 0,
            adjustment: 0,
          });
        });

        tempWeekByIdentity.forEach(rec => {
          (branchRows[rec.branchName] ||= []).push({
            id: rec.id,
            name: rec.name,
            sourceBranch: rec.sourceBranch,
            entries: Array.from(rec.entriesByDate.values()),
          });
        });

        return { start: weekStart, end: weekEnd, branches: branchRows };
      });

      const monthly: ExcelMonthlySection = {
        branches: Object.fromEntries(Object.entries(monthlyConsolidation.grouped).map(([branchName, branchData]) => [
          branchName,
          Object.values(branchData).map(employee => ({
            id: employee.employee.id,
            name: `${employee.employee.first_name} ${employee.employee.last_name}`.trim(),
            weeklyHours: employee.weeklyHours,
            lastMonthAdjustment: employee.lastMonthAdj,
            holidayHours: employee.holidayHrs,
            sickHours: employee.sickHrs,
          })),
        ])),
      };
      const monthlyWithTemporary = includeTemporaryEmployeesInMonthlyExport(monthly, Object.fromEntries(
        Object.entries(monthlyTempByBranch).map(([branchName, employees]) => [
          branchName,
          employees.map(employee => ({ id: employee.id, name: employee.name, weeklyHours: employee.weeklyHours })),
        ]),
      ));

      const filename = `Timesheet_${format(payroll.end, 'MMM_yyyy')}.xlsx`;
      exportTimesheetWorkbook(weeks, monthlyWithTemporary, filename, `${format(payroll.start, 'dd MMM yyyy')} - ${format(payroll.end, 'dd MMM yyyy')}`);
      if (searchQuery.trim()) toast.warning(`Only staff matching "${searchQuery.trim()}" are in this file. Clear the search box and export again for everyone.`, { duration: 10000 });
      else toast.success('Formatted Excel timesheet exported.');
    } catch (error) {
      console.error('Timesheet Excel export failed:', error);
      toast.error('Could not create the formatted Excel timesheet.');
    }
  };

  const formatTimeDisplay = (time: string | null) => {
    if (!time) return '';
    try {
      const [h, m] = time.split(':').map(Number);
      const period = h >= 12 ? 'PM' : 'AM';
      const hour12 = h % 12 || 12;
      return `${hour12}:${m.toString().padStart(2, '0')} ${period}`;
    } catch {
      return time;
    }
  };

  // Times are only shown after the same passcode check as the table
  const openPrint = (weekIndex: number) => { checkStoreVerification(() => setPrintWeekIndex(weekIndex)); };

  // With no single branch picked, temporary staff of every branch in view are listed (HR: only their branches)
  const tempBranchesInView = useMemo(() => {
    if (canViewFilters && filterMode === 'organization' && selectedOrg) {
      return branches
        .filter(b => b.organization_id === selectedOrg && (scopedBranchIds.length === 0 || scopedBranchIds.includes(b.id)))
        .map(b => b.id);
    }
    return user?.role === 'hr' ? scopedBranchIds : [];
  }, [canViewFilters, filterMode, selectedOrg, branches, scopedBranchIds, user?.role]);

  const canEditEntryDate = (entryDate: string | null | undefined) =>
    isDateStringInPayrollPeriod(entryDate, currentMonth) && !sheetLocked(selectedTimesheet);

  return (
    <div className="space-y-6">
      {/* Premium Header */}
      <Card className="border-0 bg-gradient-to-r from-primary/5 via-primary/10 to-accent/5">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                <FileSpreadsheet className="h-7 w-7 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Staff Attendance Details</h1>
                <p className="text-muted-foreground">
                  Payroll: {format(getPayrollPeriod(currentMonth).start, 'dd MMM yyyy')} - {format(getPayrollPeriod(currentMonth).end, 'dd MMM yyyy')}
                </p>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <Tabs value={viewTab} onValueChange={(v) => setViewTab(v as 'weekly' | 'monthly')} className="bg-background rounded-lg p-1 shadow-sm">
                <TabsList className="grid grid-cols-2 gap-1">
                  <TabsTrigger value="weekly" className="text-sm">Weekly Entry</TabsTrigger>
                  <TabsTrigger value="monthly" className="text-sm">Monthly</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="flex items-center gap-1 bg-background rounded-lg p-1 shadow-sm">
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Previous payroll month" onClick={() => goToMonth(subMonths(currentMonth, 1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-3 text-sm font-medium min-w-[100px] text-center">{format(getPayrollPeriod(currentMonth).end, 'MMM yyyy')}</span>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Next payroll month" onClick={() => goToMonth(addMonths(currentMonth, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              
              {viewTab === 'weekly' && (
                <div className="flex items-center gap-1 bg-background rounded-lg p-1 shadow-sm">
                  <Button size="sm" variant={entryView === 'full' ? 'default' : 'ghost'} className="h-7 text-xs" onClick={() => setEntryView('full')}>Full View</Button>
                  <Button size="sm" variant={entryView === 'single' ? 'default' : 'ghost'} className="h-7 text-xs" onClick={() => setEntryView('single')}>Weekly View</Button>
                </div>
              )}

              {viewTab === 'weekly' && entryView === 'single' && (
                <Select value={String(selectedWeekIndex)} onValueChange={(v) => setSelectedWeekIndex(Number(v))}>
                  <SelectTrigger className="w-28 bg-background shadow-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {monthWeeks.map((_, idx) => (
                      <SelectItem key={idx} value={String(idx)}>WEEK {idx + 1}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              
              {viewTab === 'weekly' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="shadow-sm"
                  onClick={() => openPrint(entryView === 'single' ? selectedWeekIndex : getCurrentPayrollWeekIndex(monthWeeks))}
                >
                  <Printer className="h-4 w-4 mr-2" />Print Schedule
                </Button>
              )}

              {canExport && (
                <Button variant="outline" size="sm" onClick={exportToExcel} className="shadow-sm">
                  <Download className="h-4 w-4 mr-2" />Export
                </Button>
              )}
              
              {/* Monthly Lock/Submit */}
              <TimesheetMonthLock
                branchId={user?.role === 'manager' ? user?.branchId || null : (selectedBranch || null)}
                organizationId={user?.role === 'manager' ? user?.organizationId : (selectedOrg || branches.find(b => b.id === selectedBranch)?.organization_id || null)}
                monthStart={getPayrollPeriod(currentMonth).start}
                onChanged={() => setLockVersion(v => v + 1)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <MonthCloseReminder key={lockVersion} branchId={lockBranchId} />

      {printWeekIndex !== null && (
        <PrintScheduleDialog
          onClose={() => setPrintWeekIndex(null)}
          weeks={monthWeeks}
          initialWeekIndex={printWeekIndex}
          initialBranchId={user?.role === 'manager' ? user?.branchId || '' : selectedBranch}
          branches={user?.role === 'manager' && user?.branchId
            ? []
            : branches.filter(b => scopedBranchIds.length === 0 || scopedBranchIds.includes(b.id))}
        />
      )}

      {canViewFilters && (
        <OrgBranchFilter 
          organizations={organizations} 
          branches={branches} 
          viewMode={filterMode}
          selectedOrg={selectedOrg} 
          selectedBranch={selectedBranch} 
          onViewModeChange={setFilterMode}
          onOrgChange={setSelectedOrg} 
          onBranchChange={setSelectedBranch} 
        />
      )}

      {isTimesheetLockedForStore ? (
        <Card className="border border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 shadow-sm p-12 text-center my-6">
          <div className="max-w-md mx-auto space-y-4">
            <div className="h-16 w-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-inner ring-1 ring-amber-500/20">
              <Lock className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">Passcode Verification Required</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Shift timings, employee entries, and weekly totals are locked. Enter the Super Admin security passcode to view and edit timesheets.
              </p>
            </div>
            <Button
              onClick={() => setPasscodeModalOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-medium px-6 shadow"
            >
              <KeyRound className="h-4 w-4 mr-2" />
              Enter Passcode
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Staff</p>
              <p className="text-xl font-bold">{filteredEmployees.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold uppercase tracking-wide">Hours</p>
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
              {formatHours((viewTab === 'weekly' ? weeklyGrandTotals.worked : monthlyGrandTotals.totalHours))}
            </p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950 dark:to-amber-900">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wide">Holiday</p>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">
              {formatHours((viewTab === 'weekly' ? weeklyGrandTotals.holiday : monthlyGrandTotals.holidayHrs))}
            </p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-gradient-to-br from-rose-50 to-rose-100 dark:from-rose-950 dark:to-rose-900">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold uppercase tracking-wide">Sick</p>
            <p className="text-2xl font-bold text-rose-700 dark:text-rose-300">
              {formatHours((viewTab === 'weekly' ? weeklyGrandTotals.sick : monthlyGrandTotals.sickHrs))}
            </p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wide">Total</p>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
              {formatHours((viewTab === 'weekly' 
                ? calculatePayableWeekTotal({ worked: weeklyGrandTotals.worked, holiday: weeklyGrandTotals.holiday, sick: weeklyGrandTotals.sick, adjustment: weeklyGrandTotals.adj })
                : monthlyGrandTotals.totalHrs
              ))}
            </p>
          </CardContent>
        </Card>
      </div>
      {viewTab === 'weekly' && entryView === 'full' && (
        <p className="-mt-2 text-xs text-muted-foreground">The figures above and the Create All button are for Week {selectedWeekIndex + 1} only. Each week's own totals are below.</p>
      )}

      {/* Store Account Security Banner for Weekly Scheduling */}
      {user?.role === 'manager' && (
        <>
          {/* Two-Factor Mode Banner */}
          {tsVerificationMode === 'two_factor' && (
            <div className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm transition-all ${
              isStoreVerified
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-amber-500/10 border-amber-500/30'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                  isStoreVerified
                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                }`}>
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {isStoreVerified ? 'Weekly Scheduling Unlocked' : '2-Step Mail Verification Required for Weekly Scheduling'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isStoreVerified
                      ? `Store account session verified via Resend (${user?.email}). You can create and edit weekly shifts.`
                      : `Before store accounts can do scheduling in Weekly View, confirm your identity with a code sent to ${user?.email}.`}
                  </p>
                </div>
              </div>
              {!isStoreVerified && (
                <Button
                  onClick={triggerStore2FA}
                  disabled={isSendingStore2FA}
                  className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-medium"
                >
                  {isSendingStore2FA ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Sending code...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 mr-2" />
                      Verify with Email Code
                    </>
                  )}
                </Button>
              )}
            </div>
          )}

          {/* Passcode Mode Banner (Only shown if passcode is configured) */}
          {tsVerificationMode === 'passcode' && isPasscodeConfigured && (
            <div className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm transition-all ${
              isStoreVerified
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-amber-500/10 border-amber-500/30'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                  isStoreVerified
                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                }`}>
                  {isStoreVerified ? <ShieldCheck className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {isStoreVerified ? 'Weekly Scheduling Unlocked (Passcode Authorized)' : 'Super Admin Passcode Required for Weekly Scheduling'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isStoreVerified
                      ? 'Weekly shifts are unlocked for scheduling. You can create, edit, and update weekly rota shifts.'
                      : 'Store managers must enter the security passcode authorized by Super Admin to create and update weekly shifts.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isStoreVerified ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      clearTimesheetSessionVerified();
                      setIsStoreVerified(false);
                      toast.info('Weekly scheduling locked');
                    }}
                    className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                  >
                    <Lock className="h-4 w-4 mr-1.5" />
                    Lock Scheduling
                  </Button>
                ) : (
                  <Button
                    onClick={() => {
                      setPendingStoreAction(null);
                      setPasscodeModalOpen(true);
                    }}
                    className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-medium"
                  >
                    <KeyRound className="h-4 w-4 mr-2" />
                    Enter Passcode
                  </Button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Search and Actions */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search employees..." 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-10 bg-background shadow-sm" 
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={refreshAll} disabled={loading || monthLoading} className="shadow-sm">
          <RefreshCw className={`h-4 w-4 mr-2 ${loading || monthLoading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
        {viewTab === 'weekly' && !loading && !weekFailed && employeesWithoutTimesheet.length > 0 && (
          <Button onClick={() => checkStoreVerification(createAllTimesheets)} disabled={creatingAll} className="shadow-sm">
            {creatingAll ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
            {creatingAll ? 'Creating...' : `Create All for Week ${selectedWeekIndex + 1} (${employeesWithoutTimesheet.length})`}
          </Button>
        )}
        </div>
      </div>

      {viewTab === 'weekly' && entryView === 'full' ? (
        /* Loads its own data, so it does not wait for the single-week table */
        <FullMonthEntryView
          reloadToken={fullViewVersion}
          onPrintWeek={openPrint}
          currentMonth={currentMonth}
          filterMode={filterMode}
          selectedOrg={selectedOrg}
          selectedBranch={selectedBranch}
          searchQuery={searchQuery}
          onJumpToWeek={(wi) => { setEntryView('single'); setSelectedWeekIndex(wi); }}
        />
      ) : (viewTab === 'weekly' ? loading : monthLoading || tempMonth === 'loading') ? (
        <div className="flex items-center justify-center h-40">
          <NizaLoaderInline />
        </div>
      ) : viewTab === 'weekly' && weekFailed ? (
        <LoadError what="this week's timesheets" onRetry={() => fetchData({ weekOnly: !monthFailed })} />
      ) : viewTab === 'monthly' && (monthFailed || tempMonth === 'failed') ? (
        <LoadError
          what="this month's timesheets"
          onRetry={() => { if (monthFailed) fetchData(); if (tempMonth === 'failed') setTempVersion(v => v + 1); }}
        />
      ) : viewTab === 'weekly' ? (
        <>
        {/* Weekly View */}
        <Card className="overflow-hidden shadow-sm">
          <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/5 to-transparent border-b">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 flex-wrap">
              <Calendar className="h-4 w-4 text-primary" />
              WEEK {selectedWeekIndex + 1} • {currentWeekStart && format(currentWeekStart, 'dd MMM')} - {weekEnd && format(weekEnd, 'dd MMM yyyy')}
              {editingDisabled && (
                <Badge variant="outline" className="bg-amber-50 border-amber-300 text-amber-800 text-[10px] gap-1">
                  <Lock className="h-3 w-3" /> Locked - Read-Only
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <ScrollArea className="w-full">
            <div className="min-w-[1400px]">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="w-40 sticky left-0 bg-muted/30 z-10 font-bold">NAME</TableHead>
                     {weekDays.map((day, i) => {
                      const inPayroll = isDateInPayrollPeriod(day, currentMonth);
                      return (
                        <TableHead key={i} colSpan={2} className={`text-center border-x min-w-[100px] ${inPayroll ? 'bg-muted/20' : 'bg-muted/50 opacity-50'}`}>
                          <div className="font-bold">{DAYS_SHORT[i]}</div>
                          <div className="text-[10px] text-muted-foreground font-normal">{format(day, 'dd/MM')}</div>
                        </TableHead>
                      );
                    })}
                    <TableHead className="text-center bg-blue-50 dark:bg-blue-950/50 font-bold min-w-[60px]">HOURS</TableHead>
                    <TableHead className="text-center bg-amber-50 dark:bg-amber-950/50 font-bold min-w-[60px]">HOLIDAY</TableHead>
                    <TableHead className="text-center bg-rose-50 dark:bg-rose-950/50 font-bold min-w-[60px]">SICK</TableHead>
                    <TableHead className="text-center bg-purple-50 dark:bg-purple-950/50 font-bold min-w-[60px]">ADJ+/-</TableHead>
                    <TableHead className="text-center bg-emerald-50 dark:bg-emerald-950/50 font-bold min-w-[60px]">TOTAL</TableHead>
                    <TableHead className="text-center min-w-[80px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.keys(groupedTimesheets).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={21} className="py-8 text-center text-sm text-muted-foreground">
                        {searchQuery.trim()
                          ? `Nobody matching "${searchQuery.trim()}" has a timesheet this week.`
                          : employeesWithoutTimesheet.length > 0
                            ? 'No timesheets for this week yet. Use the Create All button above to start them.'
                            : 'No timesheets for this week.'}
                      </TableCell>
                    </TableRow>
                  )}
                  {Object.entries(groupedTimesheets).map(([branchName, data]) => (
                    <React.Fragment key={branchName}>
                      {/* Branch Header */}
                      <TableRow className="bg-primary/5 hover:bg-primary/10">
                        <TableCell colSpan={21} className="py-2 font-semibold text-primary text-xs sticky left-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>📍 {branchName}</span>
                            <Badge variant="secondary" className="text-[10px]">{data.timesheets.length} staff</Badge>
                            {(() => {
                              // The branch the hours were worked at: a person's own branch changes when they move
                              const branchId = data.timesheets[0]?.branch_id || data.timesheets[0]?.employee?.branch_id;
                              const target = branchId ? branchTargets[branchId] : undefined;
                              const tempHrs = branchId ? (tempHoursByBranch[branchId] || 0) : 0;
                              const scheduled = data.totals.worked + tempHrs;
                              if (!target || target.target <= 0) {
                                return tempHrs > 0 ? (
                                  <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
                                    +{formatHours(tempHrs)}h temp
                                  </Badge>
                                ) : null;
                              }
                              const isLow = target.low > 0 && scheduled < target.low;
                              const isHigh = target.high > 0 && scheduled > target.high;
                              const status = isHigh ? 'high' : isLow ? 'low' : 'ok';
                              const colorCls = status === 'high'
                                ? 'bg-rose-100 text-rose-700 border-rose-300'
                                : status === 'low'
                                  ? 'bg-amber-100 text-amber-700 border-amber-300'
                                  : 'bg-emerald-100 text-emerald-700 border-emerald-300';
                              const label = status === 'high' ? 'HIGH' : status === 'low' ? 'LOW' : 'ON TARGET';
                              const tooltip = `Scheduled: ${formatHours(scheduled)}h (perm ${formatHours(data.totals.worked)}h${tempHrs > 0 ? ` + temp ${formatHours(tempHrs)}h` : ''}) • Target ${target.target}h • Low <= ${target.low}h • High >= ${target.high}h`;
                              return (
                                <>
                                  <Badge
                                    variant="outline"
                                    className={`text-[10px] font-bold border ${colorCls}`}
                                    title={tooltip}
                                  >
                                    {formatHours(scheduled)}h / {target.target}h • {label}
                                  </Badge>
                                  {tempHrs > 0 && (
                                    <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200" title="Temporary staff hours included in scheduled total">
                                      incl. {formatHours(tempHrs)}h temp
                                    </Badge>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </TableCell>
                      </TableRow>
                      {/* Employee Rows */}
                      {data.timesheets.map((ts, idx) => {
                        const inPeriod = getTsInPeriodTotals(ts, currentMonth);
        const total = calculatePayableWeekTotal({ worked: inPeriod.worked, holiday: inPeriod.holiday, sick: inPeriod.sick, adjustment: inPeriod.adj });
                        return (
                          <TableRow key={ts.id} className={idx % 2 === 0 ? 'bg-background' : 'bg-muted/20'}>
                            <TableCell className="sticky left-0 bg-inherit z-10 font-medium">
                              {`${ts.employee?.first_name || ''} ${ts.employee?.last_name || ''}`.trim().toUpperCase()}
                              {ts.status === 'approved' && (
                                <Badge variant="outline" className="ml-1 px-1 py-0 text-[9px] border-emerald-300 bg-emerald-50 text-emerald-700">Approved</Badge>
                              )}
                              {!editingDisabled && sheetLocked(ts) && (
                                <span title="This branch's payroll month is locked: read-only"><Lock className="inline h-3 w-3 ml-1 text-amber-600" /></span>
                              )}
                            </TableCell>
                            {DAYS_OF_WEEK.map((day, dayIdx) => {
                              const entry = entryForColumn(ts, day);
                              const editingDay = inlineEditing[ts.id]?.[day];
                              const hasEdit = !!editingDay;
                              const inPayroll = isDateInPayrollPeriod(weekDays[dayIdx], currentMonth);
                              
                              // Determine cell background based on entry type or hours
                              const holidayHours = Number(entry?.holiday_hours) || 0;
                              const sickHours = Number(entry?.sick_hours) || 0;
                              const isHoliday = holidayHours > 0;
                              const isSick = sickHours > 0;
                              
                              const cellBgClass = !inPayroll
                                ? 'bg-muted/60 opacity-40'
                                : isHoliday 
                                  ? 'bg-amber-100/70 dark:bg-amber-900/30' 
                                  : isSick 
                                    ? 'bg-rose-100/70 dark:bg-rose-900/30' 
                                    : '';
                              
                              const hasShiftData = !!(entry?.shift_start_time || entry?.shift_end_time);
                              return (
                                <React.Fragment key={dayIdx}>
                                  <TableCell className={`text-center px-1 border-l text-[10px] ${cellBgClass}`}>
                                    {!inPayroll && !hasShiftData ? (
                                      <span className="text-muted-foreground">-</span>
                                    ) : hasEdit ? (
                                      <Input
                                        type="time"
                                        step={HALF_HOUR_TIME_STEP}
                                        value={editingDay?.start ?? entry?.shift_start_time ?? ''}
                                        data-shift-cell={`${ts.id}-${day}`}
                                        onChange={(e) => {
                                          const v = e.target.value;
                                          if (isHalfTypedTime(e.target)) return;
                                          handleInlineTimeChange(ts.id, day, 'start', snapToHalfHour(v));
                                        }}
                                        className="h-6 text-[10px] p-1 w-full"
                                        onBlur={(e) => {
                                          const next = e.relatedTarget as HTMLElement | null;
                                          if (next?.getAttribute?.('data-shift-cell') === `${ts.id}-${day}`) return;
                                          if (next?.getAttribute?.('data-reset-cell') === `${ts.id}-${day}`) return;
                                          saveInlineTime(ts, day);
                                        }}
                                      />
                                    ) : (
                                      <span 
                                         className={`${inPayroll ? 'cursor-pointer hover:bg-primary/10' : 'italic opacity-70 cursor-not-allowed'} px-1 py-0.5 rounded`}
                                         onClick={() => {
                                           if (!inPayroll) {
                                             toast.error('This date is outside the selected 21st-20th payroll period.');
                                             return;
                                           }
                                           if (sheetLocked(ts)) {
                                             toast.error('This payroll period is locked for this branch. Contact a Super Admin to unlock.');
                                             return;
                                           }
                                           checkStoreVerification(() => {
                                             handleInlineTimeChange(ts.id, day, 'start', entry?.shift_start_time || '', { start: entry?.shift_start_time || '', end: entry?.shift_end_time || '' });
                                           });
                                         }}
                                         title={!inPayroll ? 'Date is outside current payroll period (21st-20th cycle)' : ''}
                                      >
                                        {formatTimeDisplay(entry?.shift_start_time || null) || (isHoliday ? 'HOL' : isSick ? 'SICK' : '-')}
                                      </span>
                                    )}
                                  </TableCell>
                                  <TableCell className={`text-center px-1 border-r text-[10px] ${cellBgClass}`}>
                                    {!inPayroll && !hasShiftData ? (
                                      <span className="text-muted-foreground">-</span>
                                    ) : hasEdit ? (
                                      <div className="flex items-center gap-0.5">
                                        <Input
                                          type="time"
                                          step={HALF_HOUR_TIME_STEP}
                                          value={editingDay?.end ?? entry?.shift_end_time ?? ''}
                                          data-shift-cell={`${ts.id}-${day}`}
                                          onChange={(e) => {
                                            const v = e.target.value;
                                            if (isHalfTypedTime(e.target)) return;
                                            handleInlineTimeChange(ts.id, day, 'end', snapToHalfHour(v));
                                          }}
                                          className="h-6 text-[10px] p-1 w-full"
                                          onBlur={(e) => {
                                            const next = e.relatedTarget as HTMLElement | null;
                                            if (next?.getAttribute?.('data-shift-cell') === `${ts.id}-${day}`) return;
                                            if (next?.getAttribute?.('data-reset-cell') === `${ts.id}-${day}`) return;
                                            saveInlineTime(ts, day);
                                          }}
                                        />
                                        <button
                                          type="button"
                                          data-reset-cell={`${ts.id}-${day}`}
                                          title="Clear shift"
                                          onMouseDown={(e) => e.preventDefault()}
                                          onClick={() => checkStoreVerification(() => resetInlineTime(ts, day))}
                                          className="h-5 w-5 flex items-center justify-center rounded hover:bg-destructive/10 text-destructive shrink-0"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <span 
                                         className={`${inPayroll ? 'cursor-pointer hover:bg-primary/10' : 'italic opacity-70 cursor-not-allowed'} px-1 py-0.5 rounded`}
                                         onClick={() => {
                                           if (!inPayroll) {
                                             toast.error('This date is outside the selected 21st-20th payroll period.');
                                             return;
                                           }
                                           if (sheetLocked(ts)) {
                                             toast.error('This payroll period is locked for this branch. Contact a Super Admin to unlock.');
                                             return;
                                           }
                                           checkStoreVerification(() => {
                                             handleInlineTimeChange(ts.id, day, 'end', entry?.shift_end_time || '', { start: entry?.shift_start_time || '', end: entry?.shift_end_time || '' });
                                           });
                                         }}
                                         title={!inPayroll ? 'Date is outside current payroll period (21st-20th cycle)' : ''}
                                      >
                                        {formatTimeDisplay(entry?.shift_end_time || null) || (isHoliday ? `${holidayHours}h` : isSick ? `${sickHours}h` : '-')}
                                      </span>
                                    )}
                                  </TableCell>
                                </React.Fragment>
                              );
                            })}
                            <TableCell className="text-center font-bold bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">
                              {inPeriod.worked > 0 ? formatHours(inPeriod.worked) : 0}
                            </TableCell>
                            <TableCell className="text-center font-bold bg-amber-50/50 dark:bg-amber-950/30 text-amber-600">
                              {inPeriod.holiday > 0 ? formatHours(inPeriod.holiday) : ''}
                            </TableCell>
                            <TableCell className="text-center font-bold bg-rose-50/50 dark:bg-rose-950/30 text-rose-600">
                              {inPeriod.sick > 0 ? formatHours(inPeriod.sick) : ''}
                            </TableCell>
                            <TableCell className="text-center font-bold bg-purple-50/50 dark:bg-purple-950/30 text-purple-600">
                              {inPeriod.adj ? formatHours(inPeriod.adj) : ''}
                            </TableCell>
                            <TableCell className="text-center font-bold bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300">
                              {formatHours(total)}
                            </TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1">
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="h-6 w-6"
                                  title="Edit timesheet"
                                  aria-label="Edit timesheet"
                                  onClick={() => checkStoreVerification(() => openTimesheetEditor(ts))}
                                >
                                  <Edit3 className="h-3 w-3" />
                                </Button>
                                {ts.status === 'approved' && canExport && !sheetLocked(ts) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-amber-600"
                                    title="Undo approval"
                                    aria-label="Undo approval"
                                    onClick={() => checkStoreVerification(() => undoApproval(ts))}
                                  >
                                    <Undo2 className="h-3 w-3" />
                                  </Button>
                                )}
                                {ts.status !== 'approved' && !sheetLocked(ts) && (
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    title="Approve timesheet"
                                    aria-label="Approve timesheet"
                                    className="h-6 w-6 text-emerald-600"
                                    onClick={() => checkStoreVerification(() => approveTimesheet(ts.id))}
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                  </Button>
                                )}
                                {/* A sheet with recorded time is payroll history: only a Super Admin may remove it. */}
                                {ts.status !== 'approved' && !sheetLocked(ts) && (user?.role === 'super_admin' || !timesheetHasRecordedTime(ts)) && (
                                  <ConfirmDeleteButton
                                    className="h-6 w-6"
                                    label="Delete timesheet"
                                    title={`Delete ${ts.employee ? `${ts.employee.first_name} ${ts.employee.last_name}'s` : 'this'} timesheet?`}
                                    description={timesheetHasRecordedTime(ts)
                                      ? `This week has ${formatHours((ts.entries || []).reduce((sum, e) => sum + entryTotal(e), 0))} hours recorded. The whole week and all its times will be permanently removed.`
                                      : 'This week has no time recorded. You can create it again later.'}
                                    successMessage="Timesheet deleted"
                                    guard={open => { checkStoreVerification(open); }}
                                    onConfirm={() => deleteTimesheet(ts)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </ConfirmDeleteButton>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {/* Branch Subtotal */}
                      <TableRow className="bg-muted/50 font-semibold hover:bg-muted/50">
                        <TableCell className="sticky left-0 bg-muted/50 z-10 text-xs">SUBTOTAL</TableCell>
                        <TableCell colSpan={14} />
                        <TableCell className="text-center bg-blue-100/50 dark:bg-blue-900/30">{formatHours(data.totals.worked)}</TableCell>
                        <TableCell className="text-center bg-amber-100/50 dark:bg-amber-900/30">{formatHours(data.totals.holiday)}</TableCell>
                        <TableCell className="text-center bg-rose-100/50 dark:bg-rose-900/30">{formatHours(data.totals.sick)}</TableCell>
                        <TableCell className="text-center bg-purple-100/50 dark:bg-purple-900/30">{formatHours(data.totals.adj)}</TableCell>
                        <TableCell className="text-center bg-emerald-100/50 dark:bg-emerald-900/30">{formatHours(data.totals.total)}</TableCell>
                        <TableCell />
                      </TableRow>
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </Card>
        <TempStaffSection
          branchId={lockBranchId}
          organizationId={
            user?.role === 'manager'
              ? user?.organizationId || null
              : (selectedOrg || branches.find(b => b.id === lockBranchId)?.organization_id || null)
          }
          weekStart={currentWeekStart}
          weekDays={weekDays}
          isLocked={editingDisabled}
          isDateInPayroll={(d) => isDateInPayrollPeriod(d, currentMonth)}
          searchQuery={searchQuery}
          onChanged={() => setTempVersion(v => v + 1)}
          branchIds={tempBranchesInView}
          isBranchLocked={branchLocked}
        />
        </>
      ) : (
        /* Monthly Consolidation View */
        <Card className="overflow-hidden shadow-sm">
          <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/5 to-transparent border-b">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              Monthly Consolidation - {format(getPayrollPeriod(currentMonth).end, 'MMMM yyyy')}
            </CardTitle>
          </CardHeader>
          <ScrollArea className="w-full">
            <div className="min-w-[1200px]">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="w-40 sticky left-0 bg-muted/30 z-10 font-bold">NAME</TableHead>
                    {monthWeeks.map((_, i) => (
                      <TableHead key={i} className="text-center font-bold min-w-[70px]">WEEK {i + 1}</TableHead>
                    ))}
                    <TableHead className="text-center font-bold bg-slate-100 dark:bg-slate-800">TOTAL</TableHead>
                    <TableHead className="text-center font-bold bg-purple-50 dark:bg-purple-950/50">(+/-) LAST MONTH</TableHead>
                    <TableHead className="text-center font-bold bg-emerald-50 dark:bg-emerald-950/50">TOTAL HRS</TableHead>
                    <TableHead className="text-center font-bold bg-amber-50 dark:bg-amber-950/50">HOLIDAY HRS</TableHead>
                    <TableHead className="text-center font-bold bg-rose-50 dark:bg-rose-950/50">SICK</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    type EmpMap = typeof monthlyConsolidation.grouped[string];
                    const merged: Record<string, EmpMap> = { ...monthlyConsolidation.grouped };
                    Object.keys(monthlyTempByBranch).forEach(bn => {
                      if (!merged[bn]) merged[bn] = {} as EmpMap;
                    });
                    return Object.entries(merged) as Array<[string, EmpMap]>;
                  })().map(([branchName, branchData]) => {
                    const branchTotals = {
                      weeks: monthWeeks.map(() => 0),
                      total: 0,
                      lastMonth: 0,
                      totalHrs: 0,
                      holiday: 0,
                      sick: 0
                    };
                    Object.values(branchData).forEach(emp => {
                      emp.weeklyHours.forEach((h, i) => branchTotals.weeks[i] += h);
                      branchTotals.total += emp.totalHours;
                      branchTotals.lastMonth += emp.lastMonthAdj;
                      branchTotals.totalHrs += emp.totalHrs;
                      branchTotals.holiday += emp.holidayHrs;
                      branchTotals.sick += emp.sickHrs;
                    });

                    return (
                      <React.Fragment key={branchName}>
                        <TableRow className="bg-primary/5 hover:bg-primary/10">
                          <TableCell colSpan={12} className="py-2 font-semibold text-primary text-xs sticky left-0">
                            📍 {branchName}
                          </TableCell>
                        </TableRow>
                        {Object.values(branchData).map((emp, idx) => (
                          <TableRow key={emp.employee.id} className={idx % 2 === 0 ? 'bg-background' : 'bg-muted/20'}>
                            <TableCell className="sticky left-0 bg-inherit z-10 font-medium">
                              {`${emp.employee.first_name || ''} ${emp.employee.last_name || ''}`.trim().toUpperCase()}
                            </TableCell>
                            {emp.weeklyHours.map((h, i) => (
                              <TableCell 
                                key={i} 
                                className="text-center cursor-pointer hover:bg-primary/10 transition-colors"
                                onClick={() => openTimesheetEditorForWeek(emp.employee.id, i, branchName)}
                                title={`Click to edit Week ${i + 1}`}
                              >
                                {h > 0 ? formatHours(h) : <span className="text-muted-foreground">-</span>}
                              </TableCell>
                            ))}
                            <TableCell className="text-center font-bold bg-slate-50 dark:bg-slate-800/50">
                              {formatHours(emp.totalHours)}
                            </TableCell>
                            <TableCell className="text-center bg-purple-50/50 dark:bg-purple-950/30">
                              {emp.lastMonthAdj !== 0 ? formatHours(emp.lastMonthAdj) : '-'}
                            </TableCell>
                            <TableCell className="text-center font-bold bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300">
                              {formatHours(emp.totalHrs)}
                            </TableCell>
                            <TableCell className="text-center bg-amber-50/50 dark:bg-amber-950/30 text-amber-600">
                              {emp.holidayHrs > 0 ? formatHours(emp.holidayHrs) : '-'}
                            </TableCell>
                            <TableCell className="text-center bg-rose-50/50 dark:bg-rose-950/30 text-rose-600">
                              {emp.sickHrs > 0 ? formatHours(emp.sickHrs) : '-'}
                            </TableCell>
                          </TableRow>
                        ))}
                        {/* Temporary Staff Rows for this branch (amber accent) */}
                        {(monthlyTempByBranch[branchName] || []).map((temp) => {
                          const tempTotal = temp.totalHours;
                          return (
                            <TableRow key={`temp-${temp.id}`} className="bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-950/30 border-l-2 border-amber-400">
                              <TableCell className="sticky left-0 bg-amber-50/40 dark:bg-amber-950/20 z-10 font-medium">
                                <div className="flex items-start gap-1.5">
                                  <Badge variant="outline" className="bg-amber-100 border-amber-300 text-amber-800 text-[9px] px-1 py-0 mt-0.5">TEMP</Badge>
                                  <div className="min-w-0">
                                    <div className="truncate text-amber-900 dark:text-amber-300">{temp.name}</div>
                                    {temp.source && <div className="text-[10px] text-amber-700/80">{temp.source}</div>}
                                  </div>
                                </div>
                              </TableCell>
                              {temp.weeklyHours.map((h, i) => (
                                <TableCell key={i} className="text-center text-amber-900 dark:text-amber-200">
                                  {h > 0 ? formatHours(h) : <span className="text-muted-foreground">-</span>}
                                </TableCell>
                              ))}
                              <TableCell className="text-center font-bold bg-slate-50 dark:bg-slate-800/50">{formatHours(tempTotal)}</TableCell>
                              <TableCell className="text-center text-muted-foreground">-</TableCell>
                              <TableCell className="text-center font-bold bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300">{formatHours(tempTotal)}</TableCell>
                              <TableCell className="text-center text-muted-foreground">-</TableCell>
                              <TableCell className="text-center text-muted-foreground">-</TableCell>
                            </TableRow>
                          );
                        })}
                        {/* Branch Subtotal */}
                        <TableRow className="bg-muted/50 font-semibold hover:bg-muted/50">
                          <TableCell className="sticky left-0 bg-muted/50 z-10 text-xs">SUBTOTAL</TableCell>
                          {branchTotals.weeks.map((w, i) => {
                            const tempW = (monthlyTempByBranch[branchName] || []).reduce((s, t) => s + (t.weeklyHours[i] || 0), 0);
                            return (
                              <TableCell key={i} className="text-center">{formatHours((w + tempW))}</TableCell>
                            );
                          })}
                          <TableCell className="text-center bg-slate-100/50">
                            {formatHours((branchTotals.total + (monthlyTempByBranch[branchName] || []).reduce((s, t) => s + t.totalHours, 0)))}
                          </TableCell>
                          <TableCell className="text-center bg-purple-100/50">{branchTotals.lastMonth !== 0 ? formatHours(branchTotals.lastMonth) : '-'}</TableCell>
                          <TableCell className="text-center bg-emerald-100/50">
                            {formatHours((branchTotals.totalHrs + (monthlyTempByBranch[branchName] || []).reduce((s, t) => s + t.totalHours, 0)))}
                          </TableCell>
                          <TableCell className="text-center bg-amber-100/50">{formatHours(branchTotals.holiday)}</TableCell>
                          <TableCell className="text-center bg-rose-100/50">{formatHours(branchTotals.sick)}</TableCell>
                        </TableRow>
                      </React.Fragment>
                    );
                  })}

                  {/* Grand Total */}
                  <TableRow className="bg-primary/10 font-bold hover:bg-primary/10">
                    <TableCell className="sticky left-0 bg-primary/10 z-10">GRAND TOTAL</TableCell>
                    {monthlyGrandTotals.weeklyTotals.map((w, i) => (
                      <TableCell key={i} className="text-center">{formatHours(w)}</TableCell>
                    ))}
                    <TableCell className="text-center">{formatHours(monthlyGrandTotals.totalHours)}</TableCell>
                    <TableCell className="text-center">-</TableCell>
                    <TableCell className="text-center text-emerald-700 dark:text-emerald-300">{formatHours(monthlyGrandTotals.totalHrs)}</TableCell>
                    <TableCell className="text-center text-amber-600">{formatHours(monthlyGrandTotals.holidayHrs)}</TableCell>
                    <TableCell className="text-center text-rose-600">{formatHours(monthlyGrandTotals.sickHrs)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </Card>
      )}
        </>
      )}

      {/* Edit Side Panel */}
      <Sheet open={showEditPanel} onOpenChange={open => { if (!open) closeEditPanel(); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Edit Timesheet
            </SheetTitle>
            <SheetDescription>
              {selectedTimesheet?.employee?.first_name} {selectedTimesheet?.employee?.last_name} • Week {selectedWeekIndex + 1}
            </SheetDescription>
          </SheetHeader>
          
          <div className="py-6 space-y-6">
            {/* Apply to All Days / Clear All Buttons */}
            {/* Both boxes are always shown (greyed out until usable). They used to appear only once a time
                was entered, which pushed every day down mid-entry, so the click meant for End Time missed. */}
            <div className="flex gap-2">
              {(() => {
                const firstEditableEntry = entries.find(e => isDateStringInPayrollPeriod(e.entry_date, currentMonth));
                const canApplyAll = !!(firstEditableEntry?.shift_start_time && firstEditableEntry?.shift_end_time);
                return (
                <div className={`flex-1 p-3 bg-primary/5 rounded-lg border border-primary/20 ${canApplyAll ? '' : 'opacity-50'}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Apply to All Days</p>
                      <p className="text-xs text-muted-foreground">
                        Copy first in-payroll day's timing to all editable days (holiday and sick days are left alone)
                      </p>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      disabled={!canApplyAll}
                      onClick={() => {
                        const firstEntry = entries.find(e => isDateStringInPayrollPeriod(e.entry_date, currentMonth));
                        if (!firstEntry) {
                          toast.error('No editable day is inside the selected 21st-20th payroll period.');
                          return;
                        }
                        if (!firstEntry.shift_start_time || !firstEntry.shift_end_time) return;
                        
                        const updated = entries.map((entry) => {
                          if (entry.id === firstEntry.id || !isDateStringInPayrollPeriod(entry.entry_date, currentMonth)) return entry;
                          // A holiday or sick day must not get a shift on top of it
                          if (Number(entry.holiday_hours) > 0 || Number(entry.sick_hours) > 0) return entry;
                          
                          const newEntry = { ...entry };
                          newEntry.shift_start_time = firstEntry.shift_start_time;
                          newEntry.shift_end_time = firstEntry.shift_end_time;
                          newEntry.break_duration_minutes = firstEntry.break_duration_minutes;
                          
                          // Recalculate hours
                          const start = newEntry.shift_start_time!;
                          const end = newEntry.shift_end_time!;
                          const breakMins = newEntry.break_duration_minutes || 0;
                          const [startH, startM] = start.split(':').map(Number);
                          const [endH, endM] = end.split(':').map(Number);
                          let totalMins = (endH * 60 + endM) - (startH * 60 + startM) - breakMins;
                          if (totalMins < 0) totalMins += 24 * 60;
                          newEntry.actual_hours = Math.round(totalMins / 60 * 100) / 100;
                          
                          return newEntry;
                        });
                        setEntries(updated);
                        toast.success('Timing applied to all days');
                      }}
                    >
                      Apply to All
                    </Button>
                  </div>
                </div>
                );
              })()}
              
              {(() => {
                const canClearAll = entries.some(e => isDateStringInPayrollPeriod(e.entry_date, currentMonth) && (e.shift_start_time || e.shift_end_time || e.actual_hours > 0));
                return (
                <div className={`p-3 bg-destructive/5 rounded-lg border border-destructive/20 ${canClearAll ? '' : 'opacity-50'}`}>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    disabled={!canClearAll}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      const updated = entries.map(entry => isDateStringInPayrollPeriod(entry.entry_date, currentMonth) ? ({
                        ...entry,
                        shift_start_time: null,
                        shift_end_time: null,
                        break_duration_minutes: 0,
                        actual_hours: 0
                      }) : entry);
                      setEntries(updated);
                      toast.success('All days cleared');
                    }}
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Clear All
                  </Button>
                </div>
                );
              })()}
            </div>

            {entries.map((entry, idx) => {
              const canEditDate = canEditEntryDate(entry.entry_date);
              return (
              <div key={idx} className={`space-y-3 p-4 rounded-lg ${canEditDate ? 'bg-muted/30' : 'bg-muted/20 opacity-70 border border-dashed border-muted-foreground/30'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{entry.day_of_week}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{format(parseLocalDate(entry.entry_date), 'dd MMM yyyy')}</span>
                    {!canEditDate && (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">{isDateStringInPayrollPeriod(entry.entry_date, currentMonth) ? 'Locked' : 'Outside payroll'}</Badge>
                    )}
                    {/* Space is always kept so the day does not shift when the first time is typed */}
                    {(
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-6 px-2 text-xs text-muted-foreground hover:text-destructive ${(entry.shift_start_time || entry.shift_end_time) ? '' : 'invisible'}`}
                        tabIndex={(entry.shift_start_time || entry.shift_end_time) ? undefined : -1}
                        disabled={!canEditDate || !(entry.shift_start_time || entry.shift_end_time)}
                        onClick={() => {
                          if (!canEditDate) {
                            toast.error('This date is outside the selected 21st-20th payroll period.');
                            return;
                          }
                          const updated = [...entries];
                          updated[idx] = {
                            ...updated[idx],
                            shift_start_time: null,
                            shift_end_time: null,
                            break_duration_minutes: 0,
                            actual_hours: 0
                          };
                          setEntries(updated);
                        }}
                      >
                        <XCircle className="h-3 w-3 mr-1" />
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Start Time</Label>
                    <Input 
                      type="time" 
                      step={HALF_HOUR_TIME_STEP}
                      value={entry.shift_start_time || ''} 
                      disabled={!canEditDate}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (isHalfTypedTime(e.target)) return;
                        updateEntry(idx, 'shift_start_time', snapToHalfHour(v) || null);
                      }}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">End Time</Label>
                    <Input 
                      type="time" 
                      step={HALF_HOUR_TIME_STEP}
                      value={entry.shift_end_time || ''} 
                      disabled={!canEditDate}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (isHalfTypedTime(e.target)) return;
                        updateEntry(idx, 'shift_end_time', snapToHalfHour(v) || null);
                      }}
                      className="mt-1"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <Label className="text-xs">Hours</Label>
                    <Input 
                      type="number" 
                      step="0.5"
                      value={entry.actual_hours === 0 ? '' : entry.actual_hours} 
                      disabled={!canEditDate}
                      onChange={(e) => updateEntry(idx, 'actual_hours', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                      className="mt-1 text-center"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Holiday</Label>
                    <Input 
                      type="number" 
                      step="0.5"
                      value={entry.holiday_hours === 0 ? '' : entry.holiday_hours} 
                      disabled={!canEditDate}
                      onChange={(e) => updateEntry(idx, 'holiday_hours', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                      className="mt-1 text-center"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Sick</Label>
                    <Input 
                      type="number" 
                      step="0.5"
                      value={entry.sick_hours === 0 ? '' : entry.sick_hours} 
                      disabled={!canEditDate}
                      onChange={(e) => updateEntry(idx, 'sick_hours', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                      className="mt-1 text-center"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">ADJ+/-</Label>
                    <Input 
                      type="number" 
                      step="0.5"
                      value={entry.adjustment_hours === 0 ? '' : entry.adjustment_hours} 
                      disabled={!canEditDate}
                      onChange={(e) => updateEntry(idx, 'adjustment_hours', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                      className="mt-1 text-center"
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>
            );})}
          </div>

          <SheetFooter className="flex gap-2">
            <Button variant="outline" onClick={closeEditPanel} disabled={saving}>Cancel</Button>
            <Button onClick={saveTimesheet} disabled={saving || sheetLocked(selectedTimesheet)}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Save Changes
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Store Account 2-Step Mail Verification Dialog */}
      <Dialog open={store2FAOpen} onOpenChange={setStore2FAOpen}>
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader>
            <DialogTitle>Store Scheduling 2-Step Verification</DialogTitle>
            <DialogDescription>
              Enter the 6-digit code sent to {user?.email} via Resend to unlock weekly scheduling.
            </DialogDescription>
          </DialogHeader>
          <CodeVerification
            email={user?.email || ''}
            title="Store Security Authorization"
            description="Enter the 6-digit code sent to your store email"
            onVerify={async (code) => {
              if (!storeChallengeToken) return { error: 'Verification session expired. Please retry.' };
              const res = await verify2FACode(storeChallengeToken, code);
              if (!res.success) {
                if (res.challengeToken) setStoreChallengeToken(res.challengeToken);
                return { error: res.error || 'Invalid verification code' };
              }
              setStoreSchedulingVerified(8);
              setIsStoreVerified(true);
              setStore2FAOpen(false);
              toast.success('Store scheduling unlocked successfully');
              if (pendingStoreAction) {
                pendingStoreAction();
                setPendingStoreAction(null);
              }
              return { error: null };
            }}
            onResend={async () => {
              if (!user?.email) return { error: 'User email not found' };
              const res = await send2FACode(user.email, 'store_scheduling');
              if (!res.success || !res.challengeToken) {
                return { error: res.error || 'Failed to resend code' };
              }
              setStoreChallengeToken(res.challengeToken);
              return { error: null };
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Store Account Passcode Verification Modal */}
      <TimesheetPasscodeModal
        open={passcodeModalOpen}
        onOpenChange={setPasscodeModalOpen}
        branchId={activeBranchId}
        branchName={activeBranchName}
        onSuccess={() => {
          setTimesheetSessionVerified();
          setIsStoreVerified(true);
          setPasscodeModalOpen(false);
          if (pendingStoreAction) {
            const actionToRun = pendingStoreAction;
            setPendingStoreAction(null);
            actionToRun();
          }
        }}
      />
    </div>
  );
}
