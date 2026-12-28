import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, Cake, Megaphone, Briefcase, GraduationCap, Users, Bell, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import { eventClockTime, eventScopeFilter } from '@/lib/eventScope';
import { fetchBirthdays } from '@/lib/birthdays';
import { todayUK } from '@/lib/ukDate';

interface EventRow {
  id: string;
  title: string;
  description: string | null;
  event_type: string | null;
  event_date: string | null;
  branch_id: string | null;
  organization_id: string | null;
  visibility: string | null;
}

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  announcement: Megaphone,
  company_event: Briefcase,
  training: GraduationCap,
  birthday: Cake,
  employee_event: Users,
  urgent: Bell,
};

export default function TodayEventsPopup() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    const today = todayUK();
    const dismissKey = `today-events-shown-${today}-${user.id}`;
    if (sessionStorage.getItem(dismissKey)) return;

    (async () => {
      let query = supabase
        .from('events')
        .select('*')
        // Only today's: event times are saved as typed, so the day is compared as typed too.
        .gte('event_date', `${today}T00:00:00+00:00`)
        .lte('event_date', `${today}T23:59:59+00:00`)
        .order('event_date', { ascending: true })
        .limit(50);

      const scope = eventScopeFilter(user);
      if (scope) query = query.or(scope);

      const [{ data, error }, birthdays] = await Promise.all([
        query,
        fetchBirthdays(today).then(r => r.birthdays.filter(b => b.date === today)).catch(() => []),
      ]);
      if (error || !data) return;

      const todays: EventRow[] = [
        ...birthdays.map(b => ({
          id: `birthday-${b.id}`, title: `${b.name}'s birthday`, description: b.branchName, event_type: 'birthday',
          event_date: null, branch_id: b.branch_id, organization_id: b.organization_id, visibility: null,
        })),
        ...(data as EventRow[]),
      ];
      if (todays.length === 0) return;
      setEvents(todays);
      setOpen(true);
      sessionStorage.setItem(dismissKey, '1');
    })();
  }, [user]);

  if (!open || events.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Calendar className="h-5 w-5" />
            </span>
            Today's Events
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 max-h-[60vh] overflow-y-auto py-2">
          {events.map((e) => {
            const Icon = ICONS[e.event_type || 'announcement'] || Bell;
            return (
              <div key={e.id} className="flex gap-3 p-3 rounded-lg border bg-card hover:bg-accent/40 transition">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-foreground">{e.title}</h4>
                    {e.event_type && (
                      <Badge variant="secondary" className="text-xs capitalize">
                        {e.event_type.replace('_', ' ')}
                      </Badge>
                    )}
                  </div>
                  {e.description && <p className="text-sm text-muted-foreground mt-1">{e.description}</p>}
                  {e.event_date && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(eventClockTime(e.event_date), 'd MMMM yyyy, HH:mm')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Dismiss for today</Button>
          <Button onClick={() => { setOpen(false); navigate('/dashboard/events'); }} className="gap-2">
            <ExternalLink className="h-4 w-4" /> View all events
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
