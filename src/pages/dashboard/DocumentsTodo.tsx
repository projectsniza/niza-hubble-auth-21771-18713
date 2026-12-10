import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { FileText, X, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { employeeHasLeft } from '@/lib/employeeLeft';

type FilterStatus = 'all' | 'review' | 'followup_7d' | 'followup_30d' | 'followup_overdue';

interface TodoDocument {
  id: string;
  name: string;
  /** What is due and when, e.g. "Expires 12 Jan 2027" */
  dueText: string;
  action: string;
  location: string;
  kind: Exclude<FilterStatus, 'all'>;
  /** Days until due (negative = overdue); null for uploads waiting for review */
  daysUntil: number | null;
  /** Where clicking the row goes */
  link: string;
}

const HORIZON_DAYS = 30;

/**
 * Documents that need someone to act: unverified documents whose follow-up or expiry date is overdue or
 * within 30 days, and staff uploads waiting for review. Access rules decide which ones each login sees;
 * people who have left are not listed.
 */
export default function DocumentsTodo() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeFilters, setActiveFilters] = useState<FilterStatus[]>(['all']);

  const { data: todoDocuments = [], isLoading, error } = useQuery({
    queryKey: ['documents-todo', user?.id, user?.role],
    enabled: !!user,
    queryFn: async (): Promise<TodoDocument[]> => {
      const today = new Date();
      const horizon = format(new Date(today.getTime() + HORIZON_DAYS * 86400000), 'yyyy-MM-dd');

      const [docsRes, subsRes] = await Promise.all([
        supabase
          .from('documents')
          .select(`id, title, file_name, expiry_date, follow_up_date, employee_id,
            employee:employees(id, first_name, last_name, status, deactivation_reason, leaving_date),
            folder:folders(name)`)
          .is('verified_at', null)
          .or(`expiry_date.lte.${horizon},follow_up_date.lte.${horizon}`)
          .order('expiry_date', { ascending: true, nullsFirst: false })
          .limit(1000),
        supabase
          .from('document_submissions')
          .select('id, document_name, created_at, submitted_by_name, employee:employees(id, first_name, last_name, status, deactivation_reason, leaving_date), branch:branches(name)')
          .eq('status', 'pending')
          .order('created_at', { ascending: true })
          .limit(1000),
      ]);
      if (docsRes.error) throw docsRes.error;
      if (subsRes.error) throw subsRes.error;

      const items: TodoDocument[] = [];
      const personName = (e: any) => (e ? `${e.first_name || ''} ${e.last_name || ''}`.trim() : '');

      for (const d of (docsRes.data || []) as any[]) {
        if (employeeHasLeft(d.employee)) continue;
        // The earlier of the two dates is the one to act on
        const dates = [
          d.expiry_date ? { label: 'Expires', date: String(d.expiry_date).slice(0, 10) } : null,
          d.follow_up_date ? { label: 'Follow up', date: String(d.follow_up_date).slice(0, 10) } : null,
        ].filter(Boolean) as { label: string; date: string }[];
        const due = dates.filter(x => x.date <= horizon).sort((a, b) => a.date.localeCompare(b.date))[0];
        if (!due) continue;
        const days = differenceInCalendarDays(parseISO(due.date), today);
        const overdue = days < 0;
        items.push({
          id: `doc-${d.id}`,
          name: d.title || d.file_name,
          dueText: `${overdue ? (due.label === 'Expires' ? 'Expired' : 'Follow-up was due') : due.label} ${format(parseISO(due.date), 'dd MMM yyyy')}`,
          action: overdue
            ? (due.label === 'Expires' ? 'Expired: replace or renew' : 'Follow-up overdue')
            : days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`,
          location: [personName(d.employee), d.folder?.name].filter(Boolean).join(' · ') || 'Documents',
          kind: overdue ? 'followup_overdue' : days <= 7 ? 'followup_7d' : 'followup_30d',
          daysUntil: days,
          link: `/dashboard/documents?filter=${overdue ? 'overdue' : 'upcoming'}`,
        });
      }

      for (const s of (subsRes.data || []) as any[]) {
        if (employeeHasLeft(s.employee)) continue;
        items.push({
          id: `sub-${s.id}`,
          name: s.document_name,
          dueText: `Uploaded ${format(new Date(s.created_at), 'dd MMM yyyy')}${s.submitted_by_name ? ` by ${s.submitted_by_name}` : ''}`,
          action: 'Waiting for review',
          location: [personName(s.employee), s.branch?.name].filter(Boolean).join(' · ') || 'Submissions',
          kind: 'review',
          daysUntil: null,
          // The Submissions tab is shown to Super Admin only
          link: user?.role === 'super_admin' ? '/dashboard/documents?filter=submissions' : '/dashboard/documents',
        });
      }

      // Overdue first, then soonest due, then uploads waiting for review
      return items.sort((a, b) => (a.daysUntil ?? 99999) - (b.daysUntil ?? 99999));
    },
  });

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    todoDocuments.forEach(d => { c[d.kind] = (c[d.kind] || 0) + 1; });
    // "within 30 days" includes the 7-day ones
    c.followup_30d = (c.followup_30d || 0) + (c.followup_7d || 0);
    return c;
  }, [todoDocuments]);

  const toggleFilter = (filter: FilterStatus) => {
    if (filter === 'all') {
      setActiveFilters(['all']);
    } else {
      const newFilters = activeFilters.filter(f => f !== 'all');
      if (activeFilters.includes(filter)) {
        const filtered = newFilters.filter(f => f !== filter);
        setActiveFilters(filtered.length === 0 ? ['all'] : filtered);
      } else {
        setActiveFilters([...newFilters, filter]);
      }
    }
  };

  const resetFilters = () => {
    setActiveFilters(['all']);
  };

  const filteredDocuments = activeFilters.includes('all')
    ? todoDocuments
    : todoDocuments.filter(doc =>
        activeFilters.includes(doc.kind) ||
        (activeFilters.includes('followup_30d') && doc.kind === 'followup_7d'));

  const filterButtons: { key: Exclude<FilterStatus, 'all'>; label: string }[] = [
    { key: 'review', label: 'Waiting for review' },
    { key: 'followup_7d', label: 'Due within 7d' },
    { key: 'followup_30d', label: 'Due within 30d' },
    { key: 'followup_overdue', label: 'Overdue' },
  ];

  const badgeClass = (kind: TodoDocument['kind']) =>
    kind === 'followup_overdue' ? 'bg-destructive/10 text-destructive border-destructive/30'
      : kind === 'followup_7d' ? 'bg-amber-100 text-amber-800 border-amber-300'
      : kind === 'review' ? 'bg-sky-100 text-sky-800 border-sky-300'
      : 'bg-muted text-foreground';

  return (
    <div className="container mx-auto p-6 space-y-6 animate-fade-in">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Documents</h1>
        <p className="text-muted-foreground">All folders &gt; To-do list</p>
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <FileText className="h-5 w-5" />
            Filter by status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-4">
            {filterButtons.map(b => (
              <Button
                key={b.key}
                variant={activeFilters.includes(b.key) ? 'default' : 'outline'}
                size="sm"
                onClick={() => toggleFilter(b.key)}
              >
                {b.label}
                <span className="ml-1.5 text-xs opacity-80">({counts[b.key] || 0})</span>
              </Button>
            ))}
            {!activeFilters.includes('all') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="text-muted-foreground"
              >
                <X className="h-4 w-4 mr-1" />
                Reset filters
              </Button>
            )}
          </div>

          <div className="rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-foreground">Name</TableHead>
                  <TableHead className="text-foreground">Action required</TableHead>
                  <TableHead className="text-foreground">Location</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-12"><NizaLoaderInline /></TableCell>
                  </TableRow>
                ) : error ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-12 text-destructive">
                      Could not load documents: {(error as Error).message}
                    </TableCell>
                  </TableRow>
                ) : filteredDocuments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-12">
                      <div className="flex flex-col items-center gap-3">
                        <Clock className="h-12 w-12 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-foreground">No pending documents</p>
                          <p className="text-sm text-muted-foreground">
                            Documents that are overdue, due within {HORIZON_DAYS} days or waiting for review appear here
                          </p>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredDocuments.map((doc) => (
                    <TableRow key={doc.id} className="cursor-pointer hover:bg-muted" onClick={() => navigate(doc.link)}>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">{doc.name}</p>
                          <p className="text-xs text-muted-foreground">{doc.dueText}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={badgeClass(doc.kind)}>{doc.action}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{doc.location}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
