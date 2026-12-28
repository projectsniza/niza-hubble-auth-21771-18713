import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Search, AlertTriangle, FileText, CheckCircle, Clock, Plus } from "lucide-react";
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import LoadError from '@/components/shared/LoadError';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { applySafetyScope, isTaskDone, isTaskDueSoon, isTaskOverdue, RISK_KINDS, RISK_STATUSES, safetyLabel, type RiskKind } from '@/lib/nizaSafe';
import { fetchAllPages } from '@/lib/supabasePagination';

const RISK_TAB: Record<RiskKind, string> = { risk: 'risk-assessments', coshh: 'coshh', hazard: 'hazards', method: 'methods' };

interface SearchItem { key: string; title: string; kind: string; link: string }

export default function NizaSafeHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [riskRecords, setRiskRecords] = useState<Record<RiskKind, any[]>>({ risk: [], coshh: [], hazard: [], method: [] });
  const [loadFailed, setLoadFailed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [incidents, setIncidents] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [tasks, setTasks] = useState<any[]>([]);
  const [currentRiskIndex, setCurrentRiskIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const today = format(new Date(), 'EEE d MMM yyyy');

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const kinds = Object.keys(RISK_KINDS) as RiskKind[];
      const [riskLists, incidentRows, taskRows] = await Promise.all([
        Promise.all(kinds.map(kind =>
          fetchAllPages<any>((from, to) =>
            applySafetyScope(
              (supabase.from(RISK_KINDS[kind].table as any) as any)
                .select(kind === 'risk' ? 'id, title, status, review_date' : kind === 'coshh' ? 'id, chemical_name' : 'id, title')
                .order('created_at', { ascending: false }).order('id'),
              user,
            ).range(from, to)
          )
        )),
        fetchAllPages<any>((from, to) =>
          applySafetyScope(
            supabase.from('incidents').select('id, title, incident_type').order('created_at', { ascending: false }).order('id'),
            user,
          ).range(from, to)
        ),
        fetchAllPages<any>((from, to) =>
          applySafetyScope(
            supabase.from('safety_tasks').select('id, title, status, due_date, assigned_to').order('due_date', { ascending: true }).order('id'),
            user,
          ).range(from, to)
        ),
      ]);

      setRiskRecords(Object.fromEntries(kinds.map((kind, i) => [kind, riskLists[i]])) as Record<RiskKind, any[]>);
      setIncidents(incidentRows);
      setTasks(taskRows);
      setLoadFailed(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  // Filter tasks for current user
  const myTasks = tasks.filter(t => t.assigned_to === user?.id);
  const overdueTasks = myTasks.filter(t => isTaskOverdue(t));
  const upcomingTasks = myTasks.filter(t => isTaskDueSoon(t));
  const totalPendingTasks = myTasks.filter(t => !isTaskDone(t)).length;
  const completedTasks = myTasks.filter(isTaskDone).length;

  // The card shows the latest five; every count uses the full list.
  const riskAssessments = riskRecords.risk.slice(0, 5);

  const q = searchTerm.trim().toLowerCase();
  const searchItems: SearchItem[] = !q ? [] : [
    ...(Object.keys(RISK_KINDS) as RiskKind[]).flatMap(kind => riskRecords[kind].map(r => ({
      key: r.id, title: r.title || r.chemical_name || '', kind: RISK_KINDS[kind].label, link: `/niza-safe/risk-management?tab=${RISK_TAB[kind]}`,
    }))),
    ...incidents.map(i => ({
      key: i.id, title: i.title || '', kind: i.incident_type === 'accident' ? 'Accident' : 'Incident',
      link: `/niza-safe/incident-management?tab=${i.incident_type === 'accident' ? 'accidents' : 'incidents'}`,
    })),
    ...tasks.map(t => ({ key: t.id, title: t.title || '', kind: 'Task', link: '/niza-safe/tasks?' })),
  ].filter(item => item.title.toLowerCase().includes(q));

  const accidents = incidents.filter(i => i.incident_type === 'accident');
  const nearMisses = incidents.filter(i => i.incident_type === 'near_miss');

  const nextRisk = () => {
    setCurrentRiskIndex((prev) => (prev + 1) % Math.max(riskAssessments.length, 1));
  };

  const prevRisk = () => {
    setCurrentRiskIndex((prev) => (prev - 1 + riskAssessments.length) % Math.max(riskAssessments.length, 1));
  };

  const isAdmin = user?.role === 'super_admin' || user?.role === 'hr' || user?.role === 'manager';

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-foreground mb-2">
          Hi, {user?.name || 'User'} <span className="text-lg font-normal text-muted-foreground">{today}</span>
        </h1>
      </div>

      <div className="flex gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search assessments, hazards, incidents and tasks..."
            aria-label="Search Niza Safe"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
          {q && (
            <Card className="absolute left-0 right-0 top-full mt-1 z-20 max-h-80 overflow-y-auto p-1 shadow-lg">
              {searchItems.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">{isLoading ? 'Loading...' : 'Nothing matches your search'}</p>
              ) : searchItems.slice(0, 20).map(item => (
                <button
                  key={item.key}
                  type="button"
                  className="w-full flex items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => navigate(`${item.link}&search=${encodeURIComponent(item.title)}`)}
                >
                  <span className="truncate">{item.title}</span>
                  <Badge variant="outline" className="flex-shrink-0">{item.kind}</Badge>
                </button>
              ))}
            </Card>
          )}
        </div>
        <Button 
          onClick={() => navigate('/niza-safe/risk-management?tab=hazards&new=1')}
          className="bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white shadow-lg"
        >
          <Plus className="h-4 w-4 mr-2" />
          Report a hazard
        </Button>
      </div>

      {loadFailed ? (
        <Card><LoadError what="the safety overview" onRetry={fetchData} /></Card>
      ) : isLoading && tasks.length === 0 && incidents.length === 0 ? (
        <div className="flex items-center justify-center h-40"><NizaLoaderInline /></div>
      ) : (
      <>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Your tasks */}
        <Card className="p-6 border-border hover:shadow-lg transition-shadow">
          <h2 className="text-xl font-semibold mb-4 text-foreground">Your tasks...</h2>
          <p className="text-sm text-muted-foreground mb-4">All your unfinished tasks</p>
          
          <div className="flex items-center justify-center py-8">
            <div className="relative">
              <div className="w-32 h-32 rounded-full border-8 border-primary/20 flex items-center justify-center">
                <span className="text-5xl font-bold text-foreground">{totalPendingTasks}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div 
              className="p-3 rounded-lg bg-destructive/10 cursor-pointer hover:bg-destructive/20 transition-colors"
              onClick={() => navigate('/niza-safe/tasks')}
            >
              <p className="text-sm font-medium text-destructive">⚠ Overdue ({overdueTasks.length})</p>
              <p className="text-sm text-muted-foreground mt-1">
                {overdueTasks.length === 0 ? 'There are no overdue tasks' : `${overdueTasks.length} task(s) need attention`}
              </p>
            </div>
            <div 
              className="p-3 rounded-lg bg-accent/10 cursor-pointer hover:bg-accent/20 transition-colors"
              onClick={() => navigate('/niza-safe/tasks')}
            >
              <p className="text-sm font-medium text-foreground">⏰ Due in the next 7 days ({upcomingTasks.length})</p>
              <p className="text-sm text-muted-foreground mt-1">
                {upcomingTasks.length === 0 ? 'There are no upcoming tasks' : `${upcomingTasks.length} task(s) due soon`}
              </p>
            </div>
          </div>

          <Button 
            variant="link" 
            className="mt-4 p-0 text-primary hover:text-primary/80"
            onClick={() => navigate('/niza-safe/tasks')}
          >
            View all →
          </Button>
        </Card>

        {/* Risk assessments */}
        <Card className="p-6 border-border hover:shadow-lg transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="bg-gradient-to-r from-primary to-accent text-white w-8 h-8 rounded-full flex items-center justify-center font-semibold shadow-lg">
                {riskRecords.risk.length}
              </span>
              <h2 className="text-lg font-semibold text-foreground">Risk assessments</h2>
              <Button 
                variant="link" 
                className="text-primary p-0 hover:text-primary/80"
                onClick={() => navigate('/niza-safe/risk-management')}
              >
                View all →
              </Button>
            </div>
            {isAdmin && (
              <Button 
                onClick={() => navigate('/niza-safe/risk-management?tab=risk-assessments&new=1')}
                className="bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white shadow-lg h-8 text-sm"
              >
                Create +
              </Button>
            )}
          </div>

          {riskAssessments.length > 0 ? (
            <div className="flex items-center gap-4 mb-6">
              <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary/10" onClick={prevRisk}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Card className="flex-1 p-4 border-accent/30 bg-gradient-to-br from-accent/10 to-primary/5">
                <h3 className="font-semibold text-foreground">{riskAssessments[currentRiskIndex]?.title}</h3>
                <Badge variant="outline" className="mt-2">{safetyLabel(riskAssessments[currentRiskIndex]?.status, RISK_STATUSES.risk)}</Badge>
                <p className="text-xs text-primary mt-2">
                  {riskAssessments[currentRiskIndex]?.review_date 
                    ? `Review: ${format(new Date(riskAssessments[currentRiskIndex].review_date), 'PPP')}`
                    : 'No review date set'}
                </p>
              </Card>
              <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary/10" onClick={nextRisk}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No risk assessments yet</p>
            </div>
          )}

          {/* Incidents section */}
          <div className="mt-8">
            <div className="flex gap-4 border-b border-border mb-4">
              <button 
                className="pb-2 border-b-2 border-primary text-primary font-medium"
                onClick={() => navigate('/niza-safe/incident-management?tab=accidents')}
              >
                Accidents ({accidents.length})
              </button>
              <button 
                className="pb-2 text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => navigate('/niza-safe/incident-management?tab=incidents')}
              >
                Incidents ({nearMisses.length})
              </button>
            </div>

            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="bg-gradient-to-r from-destructive to-destructive/70 text-white w-8 h-8 rounded-full flex items-center justify-center font-semibold shadow-lg">
                  {accidents.length}
                </span>
                <span className="font-semibold text-foreground">Accidents</span>
              </div>
              <Button 
                onClick={() => navigate('/niza-safe/incident-management?tab=accidents&new=1')}
                className="bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white shadow-lg h-8 text-sm"
              >
                Report +
              </Button>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              In the unfortunate event of an accident, you can log the details and allow 'Responsible Persons' to conduct investigations to identify root causes to prevent re-occurrence.
            </p>
          </div>
        </Card>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
        <Card 
          className="p-6 cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => navigate('/niza-safe/risk-management')}
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-lg">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Risk Assessments</p>
              <p className="text-2xl font-bold text-foreground">{riskRecords.risk.length}</p>
            </div>
          </div>
        </Card>

        <Card 
          className="p-6 cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => navigate('/niza-safe/incident-management')}
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-destructive/10 rounded-lg">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Accidents and Incidents</p>
              <p className="text-2xl font-bold text-foreground">{incidents.length}</p>
            </div>
          </div>
        </Card>

        <Card 
          className="p-6 cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => navigate('/niza-safe/tasks')}
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-500/10 rounded-lg">
              <Clock className="h-6 w-6 text-amber-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">My Pending Tasks</p>
              <p className="text-2xl font-bold text-foreground">{totalPendingTasks}</p>
            </div>
          </div>
        </Card>

        <Card 
          className="p-6 cursor-pointer hover:shadow-lg transition-shadow"
          onClick={() => navigate('/niza-safe/tasks')}
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-green-500/10 rounded-lg">
              <CheckCircle className="h-6 w-6 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">My Completed Tasks</p>
              <p className="text-2xl font-bold text-foreground">{completedTasks}</p>
            </div>
          </div>
        </Card>
      </div>
      </>
      )}
    </div>
  );
}
