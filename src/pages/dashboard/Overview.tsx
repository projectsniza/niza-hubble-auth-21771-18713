import { Card } from '@/components/ui/card';
import { fetchDueDocuments } from '@/lib/dueDocuments';
import { todayUK } from '@/lib/ukDate';
import { fetchAllPages } from '@/lib/supabasePagination';
import HeroArt from '@/components/ui/hero-art';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Users, Clock, TrendingUp, Calendar, ArrowUpRight, Sparkles, Bell, FileText, UserPlus, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { format, formatDistanceToNow } from 'date-fns';

interface DocumentFollowUp {
  id: string;
  title: string;
  file_name: string;
  due_date: string;
  expires: boolean;
  employee: { first_name: string; last_name: string } | null;
}

interface PendingApproval {
  id: string;
  employee_id: string;
  submitted_at: string;
  employee: {
    first_name: string;
    last_name: string;
    job_title: string | null;
    join_date: string | null;
  } | null;
}

interface DailyReport {
  id: string;
  title: string;
  report_type: string | null;
  submitted_at: string | null;
  branch?: { name: string } | null;
}

interface MaintenanceTicket {
  id: string;
  title: string;
  priority: string | null;
  status: string | null;
  created_at: string | null;
  branch?: { name: string } | null;
}

interface Stats {
  totalEmployees: number;
  presentToday: number;
  pendingApprovals: number;
  activeEvents: number;
}

export default function Overview() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fetchedRef = useRef(false);
  
  const [overdueFollowUps, setOverdueFollowUps] = useState<DocumentFollowUp[]>([]);
  const [upcomingFollowUps, setUpcomingFollowUps] = useState<DocumentFollowUp[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyReport[]>([]);
  const [maintenanceTickets, setMaintenanceTickets] = useState<MaintenanceTicket[]>([]);
  const [stats, setStats] = useState<Stats>({ totalEmployees: 0, presentToday: 0, pendingApprovals: 0, activeEvents: 0 });
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    const today = todayUK();
    
    const [activeStaff, clockIns, approvalsRes, eventsRes] = await Promise.all([
      fetchAllPages<{ user_id: string | null }>((from, to) =>
        supabase.from('employees').select('user_id').eq('status', 'active').order('id').range(from, to)),
      fetchAllPages<{ user_id: string }>((from, to) =>
        supabase.from('clock_ins').select('user_id')
          .gte('clock_in_time', new Date(`${today}T00:00:00`).toISOString())
          .lte('clock_in_time', new Date(`${today}T23:59:59`).toISOString())
          .order('id').range(from, to)),
      supabase.from('contract_approvals').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('events').select('id', { count: 'exact', head: true })
        .gte('event_date', new Date().toISOString())
    ]);

    // People, not clock-ins: someone who clocks in twice is present once.
    const staffIds = new Set(activeStaff.map(e => e.user_id).filter(Boolean));
    const present = new Set(clockIns.map(c => c.user_id).filter(id => staffIds.has(id)));

    setStats({
      totalEmployees: activeStaff.length,
      presentToday: present.size,
      pendingApprovals: approvalsRes.count || 0,
      activeEvents: eventsRes.count || 0
    });
  }, []);

  const fetchDocumentFollowUps = useCallback(async () => {
    if (!user?.id) return;
    const all = await fetchDueDocuments(user.id).catch(error => {
      console.error('Error fetching document follow-ups:', error);
      return [];
    });
    const due = all
      .filter(d => !d.alert.snoozed && !d.alert.acknowledged)
      .map(d => ({
        id: d.doc.id,
        title: d.doc.title,
        file_name: d.doc.file_name,
        employee: d.employee,
        due_date: d.alert.dueDate,
        expires: d.alert.kind === 'expiry',
        overdue: d.alert.overdue,
      }));
    setOverdueFollowUps(due.filter(d => d.overdue));
    setUpcomingFollowUps(due.filter(d => !d.overdue));
  }, [user?.id]);

  const fetchPendingApprovals = useCallback(async () => {
    const { data } = await supabase
      .from('contract_approvals')
      .select(`id, employee_id, submitted_at, employee:employees(first_name, last_name, job_title, join_date)`)
      .eq('status', 'pending')
      .order('submitted_at', { ascending: false })
      .limit(10);
    setPendingApprovals(data || []);
  }, []);

  const fetchDailyReports = useCallback(async () => {
    const { data } = await supabase
      .from('daily_reports')
      .select(`id, title, report_type, submitted_at, branch:branches(name)`)
      .order('submitted_at', { ascending: false })
      .limit(10);
    setDailyReports(data || []);
  }, []);

  const fetchMaintenanceTickets = useCallback(async () => {
    const { data } = await supabase
      .from('maintenance_tickets')
      .select(`id, title, priority, status, created_at, branch:branches(name)`)
      .neq('status', 'resolved')
      .order('created_at', { ascending: false })
      .limit(10);
    setMaintenanceTickets(data || []);
  }, []);

  const isSuperAdminOrHr = user?.role === 'super_admin' || user?.role === 'hr';

  const fetchAllData = useCallback(async () => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    
    setLoading(true);
    await Promise.all([
      fetchStats().catch(error => console.error('Error fetching overview figures:', error)),
      isSuperAdminOrHr ? fetchDocumentFollowUps() : Promise.resolve(),
      fetchPendingApprovals(),
      fetchDailyReports(),
      fetchMaintenanceTickets()
    ]);
    setLoading(false);
  }, [fetchStats, fetchDocumentFollowUps, fetchPendingApprovals, fetchDailyReports, fetchMaintenanceTickets, isSuperAdminOrHr]);

  useEffect(() => {
    fetchAllData();

    // Single consolidated real-time channel for better performance
    const overviewChannel = supabase
      .channel('overview-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'documents' }, () => {
        if (isSuperAdminOrHr) fetchDocumentFollowUps();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contract_approvals' }, () => {
        fetchPendingApprovals();
        fetchStats().catch(error => console.error('Error fetching overview figures:', error));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_reports' }, () => fetchDailyReports())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'maintenance_tickets' }, () => fetchMaintenanceTickets())
      .subscribe();

    return () => {
      supabase.removeChannel(overviewChannel);
    };
  }, [fetchAllData, fetchDocumentFollowUps, fetchPendingApprovals, fetchDailyReports, fetchMaintenanceTickets, fetchStats, isSuperAdminOrHr]);

  const attendanceRate = useMemo(() => stats.totalEmployees > 0 
    ? ((stats.presentToday / stats.totalEmployees) * 100).toFixed(1) 
    : '0', [stats.totalEmployees, stats.presentToday]);


  // Employee View
  if (user?.role === 'employee') {
    return (
      <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto relative overflow-hidden" style={{ background: 'var(--gradient-panel)' }}>

        <div className="niza-rise relative z-10 overflow-hidden rounded-[28px] border border-white/90 bg-gradient-to-br from-white/95 via-emerald-50/70 to-lime-50/60 p-6 md:p-10 shadow-[0_1px_2px_rgba(16,60,45,0.05),0_18px_40px_-20px_rgba(10,90,60,0.35)]">
        <HeroArt className="absolute bottom-0 right-0 h-full w-auto max-w-[72%] hidden md:block" />
          <div className="relative flex items-center gap-2 mb-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium text-muted-foreground">Welcome back</span>
          </div>
          <h1 className="relative text-3xl md:text-[44px] md:leading-[1.1] font-bold tracking-tight mb-2 text-foreground">{user?.name}</h1>
          <p className="relative text-muted-foreground text-base md:text-lg">Here's your overview for today</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 relative z-10">
          {[
            { icon: Calendar, label: 'Leave Balance', value: '—', sub: 'Check attendance' },
            { icon: Clock, label: "Week's Shifts", value: '—', sub: 'View schedule' },
            { icon: TrendingUp, label: 'Training', value: '—', sub: 'View courses' },
            { icon: Calendar, label: 'Requests', value: '—', sub: 'View all' },
          ].map((item, i) => (
            <Card key={i} className="group relative overflow-hidden niza-tile hover:shadow-xl transition-all duration-300">
              <div className="p-4 md:p-6">
                <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg mb-3 md:mb-4">
                  <item.icon className="h-5 w-5 md:h-6 md:w-6 text-white" />
                </div>
                <p className="text-xs md:text-sm text-muted-foreground font-medium mb-1">{item.label}</p>
                <p className="text-xl md:text-3xl font-bold text-foreground">{item.value}</p>
                <p className="text-[10px] md:text-xs text-primary mt-1 md:mt-2">{item.sub}</p>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 relative z-10">
          <Card className="niza-tile overflow-hidden p-4 md:p-6">
            <h3 className="text-lg md:text-xl font-bold text-foreground mb-4 md:mb-6">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3 md:gap-4">
              {[
                { label: 'Request Leave', path: '/dashboard/attendance' },
                { label: 'View Payslips', path: '/dashboard/payroll' },
                { label: 'My Documents', path: '/dashboard/documents' },
                { label: 'Training', path: '/dashboard/elearning' },
              ].map((action, i) => (
                <button
                  key={i}
                  onClick={() => navigate(action.path)}
                  className="bg-gradient-to-br from-primary to-accent text-white p-3 md:p-4 rounded-xl font-semibold transition-all hover:scale-105 hover:shadow-lg text-xs md:text-sm"
                >
                  {action.label}
                </button>
              ))}
            </div>
          </Card>

          <Card className="niza-tile overflow-hidden p-4 md:p-6">
            <h3 className="text-lg md:text-xl font-bold text-foreground mb-4 md:mb-6">Recent Activity</h3>
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No recent activity</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // Admin/HR/Manager View
  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto relative overflow-hidden" style={{ background: 'var(--gradient-panel)' }}>

      {/* Welcome Header */}
      <div className="niza-rise relative z-10 overflow-hidden rounded-[28px] border border-white/90 bg-gradient-to-br from-white/95 via-emerald-50/70 to-lime-50/60 p-6 md:p-10 shadow-[0_1px_2px_rgba(16,60,45,0.05),0_18px_40px_-20px_rgba(10,90,60,0.35)]">
        <HeroArt className="absolute bottom-0 right-0 h-full w-auto max-w-[72%] hidden md:block" />
        <div className="relative flex items-center gap-2 mb-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Welcome back</span>
        </div>
        <h1 className="relative text-3xl md:text-[44px] md:leading-[1.1] font-bold tracking-tight mb-2 text-foreground">{user?.name}</h1>
        <p className="relative text-muted-foreground text-base md:text-lg">Here's your team overview for today</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 relative z-10">
        <Card className="group relative overflow-hidden niza-tile ">
          <div className="p-4 md:p-6">
            <div className="flex items-start justify-between mb-3 md:mb-4">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg">
                <Users className="h-5 w-5 md:h-6 md:w-6 text-white" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-xs md:text-sm text-muted-foreground font-medium mb-1">Total Employees</p>
            <p className="text-2xl md:text-3xl font-bold text-foreground">{loading ? '—' : stats.totalEmployees}</p>
            <p className="text-[10px] md:text-xs text-primary mt-1 md:mt-2">Active employees</p>
          </div>
        </Card>

        <Card className="group relative overflow-hidden niza-tile ">
          <div className="p-4 md:p-6">
            <div className="flex items-start justify-between mb-3 md:mb-4">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-gradient-to-br from-accent to-primary flex items-center justify-center shadow-lg">
                <Clock className="h-5 w-5 md:h-6 md:w-6 text-white" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-xs md:text-sm text-muted-foreground font-medium mb-1">Present Today</p>
            <p className="text-2xl md:text-3xl font-bold text-foreground">{loading ? '—' : stats.presentToday}</p>
            <p className="text-[10px] md:text-xs text-accent mt-1 md:mt-2">{attendanceRate}% attendance</p>
          </div>
        </Card>

        <Card className="group relative overflow-hidden niza-tile ">
          <div className="p-4 md:p-6">
            <div className="flex items-start justify-between mb-3 md:mb-4">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg">
                <UserPlus className="h-5 w-5 md:h-6 md:w-6 text-white" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-xs md:text-sm text-muted-foreground font-medium mb-1">Pending Approvals</p>
            <p className="text-2xl md:text-3xl font-bold text-foreground">{loading ? '—' : stats.pendingApprovals}</p>
            <p className="text-[10px] md:text-xs text-primary mt-1 md:mt-2">Contracts awaiting</p>
          </div>
        </Card>

        <Card className="group relative overflow-hidden niza-tile ">
          <div className="p-4 md:p-6">
            <div className="flex items-start justify-between mb-3 md:mb-4">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-gradient-to-br from-accent to-primary flex items-center justify-center shadow-lg">
                <Calendar className="h-5 w-5 md:h-6 md:w-6 text-white" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-xs md:text-sm text-muted-foreground font-medium mb-1">Upcoming Events</p>
            <p className="text-2xl md:text-3xl font-bold text-foreground">{loading ? '—' : stats.activeEvents}</p>
            <p className="text-[10px] md:text-xs text-accent mt-1 md:mt-2">This week</p>
          </div>
        </Card>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 relative z-10">
        {/* Daily Reports */}
        <Card className="niza-tile overflow-hidden">
          <div className="p-4 md:p-6">
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                <h3 className="text-lg md:text-xl font-bold text-foreground">Recent Reports</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/daily-reports')} className="text-xs md:text-sm">
                View All
              </Button>
            </div>

            {dailyReports.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Bell className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No recent reports</p>
              </div>
            ) : (
              <ScrollArea className="h-[200px]">
                <div className="space-y-3">
                  {dailyReports.map((report) => (
                    <div key={report.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="font-medium text-sm">{report.title}</p>
                        <p className="text-xs text-muted-foreground">{report.branch?.name || 'All Branches'}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="text-xs capitalize">{report.report_type || 'General'}</Badge>
                        {report.submitted_at && (
                          <p className="text-xs text-muted-foreground mt-1">{format(new Date(report.submitted_at), 'MMM dd, HH:mm')}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </Card>

        {/* Pending Contract Approvals */}
        <Card className="niza-tile overflow-hidden">
          <div className="p-4 md:p-6">
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-primary" />
                <h3 className="text-lg md:text-xl font-bold text-foreground">Pending Approvals</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/employees')} className="text-xs md:text-sm">
                View All
              </Button>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <UserPlus className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No pending approvals</p>
              </div>
            ) : (
              <ScrollArea className="h-[200px]">
                <div className="space-y-3">
                  {pendingApprovals.map((approval) => (
                    <div key={approval.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer" onClick={() => navigate('/dashboard/employees')}>
                      <div>
                        <p className="font-medium text-sm">
                          {approval.employee ? `${approval.employee.first_name} ${approval.employee.last_name}` : 'Unknown'}
                        </p>
                        <p className="text-xs text-muted-foreground">{approval.employee?.job_title || 'New Employee'}</p>
                      </div>
                      <Badge className="text-xs bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-500">
                        Pending
                      </Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </Card>

        {/* Document Follow-ups (Super Admin / HR only) */}
        {isSuperAdminOrHr && (
          <Card className="niza-tile overflow-hidden">
            <div className="p-4 md:p-6">
              <div className="flex items-center justify-between mb-4 md:mb-6">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  <h3 className="text-lg md:text-xl font-bold text-foreground">Document Follow-ups</h3>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/documents')} className="text-xs md:text-sm">
                  View All
                </Button>
              </div>

              {overdueFollowUps.length === 0 && upcomingFollowUps.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No document follow-ups</p>
                </div>
              ) : (
                <ScrollArea className="h-[200px]">
                  <div className="space-y-3">
                    {overdueFollowUps.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                        <div>
                          <p className="font-medium text-sm">{doc.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {doc.employee ? `${doc.employee.first_name} ${doc.employee.last_name}` : 'Unassigned'}
                          </p>
                        </div>
                        <Badge variant="destructive" className="text-xs">
                          {doc.expires ? 'Expired' : 'Overdue'} {formatDistanceToNow(new Date(doc.due_date), { addSuffix: false })}
                        </Badge>
                      </div>
                    ))}
                    {upcomingFollowUps.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <div>
                          <p className="font-medium text-sm">{doc.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {doc.employee ? `${doc.employee.first_name} ${doc.employee.last_name}` : 'Unassigned'}
                          </p>
                        </div>
                        <Badge variant="secondary" className="text-xs">
                          {doc.expires ? 'Expires ' : ''}{format(new Date(doc.due_date), 'MMM dd')}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </Card>
        )}

        {/* Maintenance Tickets */}
        <Card className="niza-tile overflow-hidden">
          <div className="p-4 md:p-6">
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <div className="flex items-center gap-2">
                <Wrench className="h-5 w-5 text-primary" />
                <h3 className="text-lg md:text-xl font-bold text-foreground">Maintenance</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/maintenance')} className="text-xs md:text-sm">
                View All
              </Button>
            </div>

            {maintenanceTickets.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Wrench className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No active tickets</p>
              </div>
            ) : (
              <ScrollArea className="h-[200px]">
                <div className="space-y-3">
                  {maintenanceTickets.map((ticket) => (
                    <div key={ticket.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="font-medium text-sm">{ticket.title}</p>
                        <p className="text-xs text-muted-foreground">{ticket.branch?.name || 'Unknown'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={ticket.priority === 'high' ? 'destructive' : ticket.priority === 'medium' ? 'default' : 'secondary'} className="text-xs capitalize">
                          {ticket.priority || 'low'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}