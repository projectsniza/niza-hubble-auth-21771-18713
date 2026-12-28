import { useState, useEffect, useMemo, useCallback } from "react";
import EditRecordButton, { type EditField, type EditValues } from '@/components/shared/EditRecordButton';
import { changeErrorMessage, deleteRecord, updateRecord } from '@/lib/recordChanges';
import { eventClockTime, eventScopeFilter } from '@/lib/eventScope';
import { fetchBirthdays, isWithinDays, type StaffBirthday } from '@/lib/birthdays';
import { todayUK } from '@/lib/ukDate';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Bell, Briefcase, GraduationCap, Cake, Users, Megaphone, Eye, Calendar, Pin, Trash2 } from "lucide-react";
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useOrgBranch } from '@/contexts/OrgBranchContext';
import { toast } from "sonner";
import { format } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { OrgBranchFilter } from '@/components/filters/OrgBranchFilter';

interface Event {
  id: string;
  title: string;
  description: string | null;
  event_type: string | null;
  event_date: string | null;
  visibility: string | null;
  is_pinned: boolean | null;
  views_count: number | null;
  attending_count: number | null;
  created_at: string | null;
  organization_id: string | null;
  branch_id: string | null;
  created_by: string | null;
  /** A birthday worked out from the employee record; it is not a saved event. */
  isStaffBirthday?: boolean;
}

export default function Events() {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [birthdays, setBirthdays] = useState<StaffBirthday[]>([]);
  const [missingBirthdays, setMissingBirthdays] = useState<string[]>([]);
  const [birthdayError, setBirthdayError] = useState('');
  const { organizations, branches, getBranchesByOrg } = useOrgBranch();
  const [deleteEventId, setDeleteEventId] = useState<string | null>(null);
  
  // Filter state for super admin / full HR
  const [viewMode, setViewMode] = useState<'all' | 'organization' | 'branch'>('all');
  const [selectedOrg, setSelectedOrg] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  
  const canViewFilters = user?.role === 'super_admin' || user?.role === 'hr';
  const canCreateEvent = user?.role !== 'employee';
  
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    eventType: 'announcement',
    eventDate: '',
    visibility: 'company',
    organizationId: '',
    branchId: '',
    isPinned: false
  });

  const categoryConfig = {
    all: { label: "All", icon: Bell, color: "from-primary to-accent" },
    announcement: { label: "Announcements", icon: Megaphone, color: "from-orange-500 to-orange-600" },
    company_event: { label: "Company Events", icon: Briefcase, color: "from-blue-500 to-blue-600" },
    training: { label: "Training", icon: GraduationCap, color: "from-purple-500 to-purple-600" },
    birthday: { label: "Birthdays", icon: Cake, color: "from-pink-500 to-pink-600" },
    employee_event: { label: "Employee Events", icon: Users, color: "from-green-500 to-green-600" },
    urgent: { label: "Urgent", icon: Bell, color: "from-red-500 to-red-600" },
  };

  // Get branches for dialog based on selected org
  const dialogBranches = useMemo(() => 
    newEvent.organizationId ? getBranchesByOrg(newEvent.organizationId) : [],
    [newEvent.organizationId, getBranchesByOrg]
  );

  useEffect(() => {
    fetchEvents();
    loadBirthdays();
  }, []);

  const loadBirthdays = async () => {
    try {
      const result = await fetchBirthdays(todayUK());
      setBirthdays(result.birthdays);
      setMissingBirthdays(result.missing);
      setBirthdayError('');
    } catch (error) {
      console.error('Error loading birthdays:', error);
      setBirthdayError(changeErrorMessage(error, 'Unknown error'));
    }
  };

  // dialogBranches is now computed from centralized context via getBranchesByOrg

  const fetchEvents = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('events')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100);

      // Company-wide events, plus those of the user's own organisation and branches
      const scope = eventScopeFilter(user);
      if (scope) query = query.or(scope);

      const { data, error } = await query;

      if (error) throw error;
      setEvents(data || []);
      setLoadError('');
    } catch (error) {
      console.error('Error fetching events:', error);
      setLoadError(changeErrorMessage(error, 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEvent = async () => {
    if (!newEvent.title) {
      toast.error('Please enter a title');
      return;
    }

    // For managers, force branch visibility and their own branch/org
    const isManager = user?.role === 'manager';
    const effectiveVisibility = isManager ? 'branch' : newEvent.visibility;
    const effectiveOrgId = isManager ? user?.organizationId : (effectiveVisibility !== 'company' ? newEvent.organizationId : null);
    const effectiveBranchId = isManager ? user?.branchId : (effectiveVisibility === 'branch' ? newEvent.branchId : null);

    // Validate visibility scope for non-managers
    if (!isManager) {
      if (newEvent.visibility === 'organization' && !newEvent.organizationId) {
        toast.error('Please select an organization');
        return;
      }
      if (newEvent.visibility === 'branch' && !newEvent.branchId) {
        toast.error('Please select a branch');
        return;
      }
    }

    try {
      // For managers, always include their organization_id alongside branch_id
      const insertData = {
        title: newEvent.title,
        description: newEvent.description || null,
        event_type: newEvent.eventType,
        event_date: newEvent.eventDate || null,
        visibility: effectiveVisibility,
        is_pinned: newEvent.isPinned,
        created_by: user?.id,
        organization_id: isManager ? user?.organizationId : (effectiveOrgId || null),
        branch_id: isManager ? user?.branchId : (effectiveBranchId || null)
      };

      const { error } = await supabase.from('events').insert(insertData);

      if (error) throw error;

      toast.success('Event created successfully');
      setShowCreate(false);
      setNewEvent({ title: '', description: '', eventType: 'announcement', eventDate: '', visibility: 'company', organizationId: '', branchId: '', isPinned: false });
      fetchEvents();
    } catch (error: unknown) {
      const message = changeErrorMessage(error, 'Failed to create event');
      toast.error(message);
    }
  };

  // Same as the database rule: store logins only change the events they made.
  const canChangeEvent = (event: Event) => !event.isStaffBirthday && (
    user?.role === 'super_admin' || user?.role === 'hr' || (user?.role === 'manager' && event.created_by === user.id));

  const eventFields: EditField[] = [
    { key: 'title', label: 'Title', required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
    {
      key: 'type', label: 'Type', type: 'select',
      options: ['announcement', 'company_event', 'training', 'employee_event', 'urgent', 'birthday']
        .map(value => ({ value, label: categoryConfig[value as keyof typeof categoryConfig].label })),
    },
    ...(user?.role === 'manager' ? [] : [
      {
        key: 'visibility', label: 'Visibility', type: 'select' as const,
        options: [
          { value: 'company', label: 'Entire Company' },
          { value: 'organization', label: 'Organization Only' },
          { value: 'branch', label: 'Branch Only' },
        ],
      },
      {
        key: 'organization', label: 'Organization', type: 'select' as const, required: true,
        visible: (v: EditValues) => v.visibility !== 'company',
        options: organizations.map(o => ({ value: o.id, label: o.name })),
      },
      {
        key: 'branch', label: 'Branch', type: 'select' as const, required: true,
        visible: (v: EditValues) => v.visibility === 'branch' && !!v.organization,
        options: (v: EditValues) => getBranchesByOrg(String(v.organization)).map(b => ({ value: b.id, label: b.name })),
      },
    ]),
    { key: 'date', label: 'Event Date', type: 'datetime-local' },
    { key: 'pinned', label: 'Pin to top', type: 'switch' },
  ];

  const handleEditEvent = async (event: Event, v: EditValues) => {
    const changes: Record<string, unknown> = {
      title: String(v.title).trim(),
      description: String(v.description).trim() || null,
      event_type: v.type,
      event_date: v.date || null,
      is_pinned: v.pinned,
    };
    if (user?.role !== 'manager') {
      if (v.visibility === 'branch' && !getBranchesByOrg(String(v.organization)).some(b => b.id === v.branch)) {
        throw new Error('Please select a branch of this organization');
      }
      changes.visibility = v.visibility;
      changes.organization_id = v.visibility === 'company' ? null : v.organization;
      changes.branch_id = v.visibility === 'branch' ? v.branch : null;
    }
    await updateRecord('events', event.id, changes);
    fetchEvents();
  };

  const handleDeleteEvent = async () => {
    if (!deleteEventId) return;
    
    try {
      await deleteRecord('events', deleteEventId);

      toast.success('Event deleted successfully');
      setDeleteEventId(null);
      fetchEvents();
    } catch (error: unknown) {
      const message = changeErrorMessage(error, 'Failed to delete event');
      toast.error(message);
    }
  };

  // Memoized filtering for better performance
  const birthdayEvents = useMemo<Event[]>(() => birthdays.map(b => ({
    id: `birthday-${b.id}`,
    title: `${b.name}'s birthday`,
    description: b.date === todayUK() ? 'Today' : null,
    event_type: 'birthday',
    event_date: `${b.date}T00:00`,
    visibility: b.branchName || 'Staff',
    is_pinned: false,
    views_count: null,
    attending_count: null,
    created_at: null,
    organization_id: b.organization_id,
    branch_id: b.branch_id,
    created_by: null,
    isStaffBirthday: true,
  })), [birthdays]);

  // "All" shows only the birthdays of the next 7 days; the Birthdays tab and a search show every one.
  const allItems = useMemo(() => {
    const today = todayUK();
    const shown = activeFilter === 'birthday' || searchQuery
      ? birthdayEvents
      : birthdayEvents.filter(b => isWithinDays(b.event_date!.slice(0, 10), today, 7));
    return [...shown, ...events];
  }, [birthdayEvents, events, activeFilter, searchQuery]);

  const filteredEvents = useMemo(() => allItems.filter(event => {
    const matchesSearch = event.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = activeFilter === 'all' || event.event_type === activeFilter;
    
    // Apply org/branch filters for super admin / full HR
    if (canViewFilters && viewMode !== 'all') {
      if (viewMode === 'organization' && selectedOrg) {
        return matchesSearch && matchesFilter && event.organization_id === selectedOrg;
      }
      if (viewMode === 'branch' && selectedBranch) {
        return matchesSearch && matchesFilter && event.branch_id === selectedBranch;
      }
      if (viewMode === 'branch' && selectedOrg && !selectedBranch) {
        return matchesSearch && matchesFilter && event.organization_id === selectedOrg;
      }
    }
    
    return matchesSearch && matchesFilter;
  }), [allItems, searchQuery, activeFilter, canViewFilters, viewMode, selectedOrg, selectedBranch]);

  // Memoized counts
  const counts = useMemo(() => {
    const today = todayUK();
    const soon = birthdayEvents.filter(b => isWithinDays(b.event_date!.slice(0, 10), today, 7)).length;
    const result: Record<string, number> = { all: events.length + soon, birthday: birthdayEvents.length };
    events.forEach(e => {
      const type = e.event_type || 'other';
      result[type] = (result[type] || 0) + 1;
    });
    return result;
  }, [events, birthdayEvents]);

  const QuickFilterButton = ({ category, count }: { category: string; count: number }) => {
    const config = categoryConfig[category as keyof typeof categoryConfig];
    if (!config) return null;
    const isActive = activeFilter === category;

    return (
      <Button
        variant={isActive ? "default" : "outline"}
        size="sm"
        onClick={() => setActiveFilter(category)}
        className={`gap-2 ${isActive ? `bg-gradient-to-r ${config.color} text-white border-0 shadow-lg` : ''}`}
      >
        <config.icon className="h-4 w-4" />
        {config.label}
        <Badge variant="secondary" className="ml-1">{count}</Badge>
      </Button>
    );
  };

  return (
    <div className="p-4 md:p-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 md:mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-1 md:mb-2">Events & Announcements</h1>
          <p className="text-sm md:text-base text-muted-foreground">Stay updated with company activities</p>
        </div>
        <div className="flex gap-2">
          {canCreateEvent && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Event
                </Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Event / Announcement</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Title *</Label>
                  <Input 
                    value={newEvent.title}
                    onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                    placeholder="Event title"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea 
                    value={newEvent.description}
                    onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                    placeholder="Event description"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select value={newEvent.eventType} onValueChange={(v) => setNewEvent({ ...newEvent, eventType: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="announcement">Announcement</SelectItem>
                        <SelectItem value="company_event">Company Event</SelectItem>
                        <SelectItem value="training">Training</SelectItem>
                        <SelectItem value="employee_event">Employee Event</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Visibility</Label>
                    {user?.role === 'manager' ? (
                      <div className="text-sm text-muted-foreground p-2 bg-muted rounded">
                        Branch Only (Your branch: {user?.branchId ? 'Assigned' : 'None'})
                      </div>
                    ) : (
                      <Select value={newEvent.visibility} onValueChange={(v) => setNewEvent({ ...newEvent, visibility: v, organizationId: '', branchId: '' })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="company">Entire Company</SelectItem>
                          <SelectItem value="organization">Organization Only</SelectItem>
                          <SelectItem value="branch">Branch Only</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
                
                {/* Show organization selector for org/branch visibility - not for managers */}
                {user?.role !== 'manager' && (newEvent.visibility === 'organization' || newEvent.visibility === 'branch') && (
                  <div className="space-y-2">
                    <Label>Organization *</Label>
                    <Select value={newEvent.organizationId} onValueChange={(v) => setNewEvent({ ...newEvent, organizationId: v, branchId: '' })}>
                      <SelectTrigger><SelectValue placeholder="Select organization" /></SelectTrigger>
                      <SelectContent>
                        {organizations.map(org => (
                          <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Show branch selector for branch visibility - not for managers */}
                {user?.role !== 'manager' && newEvent.visibility === 'branch' && newEvent.organizationId && (
                  <div className="space-y-2">
                    <Label>Branch *</Label>
                    <Select value={newEvent.branchId} onValueChange={(v) => setNewEvent({ ...newEvent, branchId: v })}>
                      <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                      <SelectContent>
                        {dialogBranches.map(branch => (
                          <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Event Date</Label>
                  <Input 
                    type="datetime-local"
                    value={newEvent.eventDate}
                    onChange={(e) => setNewEvent({ ...newEvent, eventDate: e.target.value })}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="pinned"
                    checked={newEvent.isPinned}
                    onChange={(e) => setNewEvent({ ...newEvent, isPinned: e.target.checked })}
                  />
                  <Label htmlFor="pinned">Pin this event</Label>
                </div>
                <Button onClick={handleCreateEvent} className="w-full">Create</Button>
              </div>
            </DialogContent>
          </Dialog>
          )}
        </div>
      </div>

      {canViewFilters && (
        <OrgBranchFilter
          organizations={organizations}
          branches={branches}
          viewMode={viewMode}
          selectedOrg={selectedOrg}
          selectedBranch={selectedBranch}
          onViewModeChange={setViewMode}
          onOrgChange={setSelectedOrg}
          onBranchChange={setSelectedBranch}
        />
      )}

      <Card className="mb-4 md:mb-6 p-3 md:p-4 border-primary/20 bg-gradient-to-r from-card to-card/50">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </Card>

      <div className="mb-4 md:mb-6">
        <h3 className="text-xs md:text-sm font-semibold text-muted-foreground mb-2 md:mb-3">QUICK FILTERS</h3>
        <div className="flex flex-wrap gap-1.5 md:gap-2">
          {Object.keys(categoryConfig).map(category => (
            <QuickFilterButton key={category} category={category} count={counts[category] || 0} />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-4">
          {activeFilter === "all" ? "All Updates" : categoryConfig[activeFilter as keyof typeof categoryConfig]?.label}
        </h2>
        
        {(loadError || birthdayError) && (
          <Card className="p-4 mb-4 border-destructive/40 bg-destructive/5 flex flex-wrap items-center justify-between gap-3" role="alert">
            <p className="text-sm">{loadError ? 'Events' : 'Staff birthdays'} could not be loaded: {loadError || birthdayError}</p>
            <Button size="sm" variant="outline" onClick={() => { fetchEvents(); loadBirthdays(); }}>Try again</Button>
          </Card>
        )}
        {activeFilter === 'birthday' && canCreateEvent && missingBirthdays.length > 0 && (
          <Card className="p-4 mb-4 bg-muted/50">
            <p className="text-sm font-medium">{missingBirthdays.length} employee(s) have no date of birth saved, so their birthday cannot be shown</p>
            <p className="text-xs text-muted-foreground mt-1">{missingBirthdays.join(', ')}. Add it in Employee Hub, Edit.</p>
          </Card>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <NizaLoaderInline />
          </div>
        ) : loadError && !filteredEvents.length ? null : filteredEvents.length === 0 ? (
          <Card className="p-12 text-center border-dashed">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Bell className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">{activeFilter === 'birthday' ? 'No birthdays to show' : 'No events or announcements'}</h3>
                {canCreateEvent && activeFilter !== 'birthday' && (
                  <p className="text-muted-foreground mb-4">Create your first event or announcement to get started</p>
                )}
              </div>
              {canCreateEvent && activeFilter !== 'birthday' && (
                <Button onClick={() => setShowCreate(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Event
                </Button>
              )}
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredEvents.map(event => {
              const config = categoryConfig[event.event_type as keyof typeof categoryConfig] || categoryConfig.announcement;
              return (
                <Card key={event.id} className="p-4 md:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-0 sm:justify-between">
                    <div className="flex gap-3 md:gap-4">
                      <div className={`w-10 h-10 md:w-12 md:h-12 rounded-lg bg-gradient-to-br ${config.color} flex items-center justify-center flex-shrink-0`}>
                        <config.icon className="h-5 w-5 md:h-6 md:w-6 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {event.is_pinned && <Pin className="h-3 w-3 md:h-4 md:w-4 text-primary" />}
                          <h3 className="font-semibold text-sm md:text-base text-foreground">{event.title}</h3>
                        </div>
                        {event.description && (
                          <p className="text-muted-foreground text-xs md:text-sm mb-2 line-clamp-2">{event.description}</p>
                        )}
                        <div className="flex items-center gap-2 md:gap-4 text-xs md:text-sm text-muted-foreground flex-wrap">
                          {event.event_date && (
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3 md:h-4 md:w-4" />
                              {format(eventClockTime(event.event_date), event.isStaffBirthday ? 'EEEE d MMMM' : 'dd MMM yyyy')}
                            </span>
                          )}
                          {!event.isStaffBirthday && (
                            <span className="flex items-center gap-1">
                              <Eye className="h-3 w-3 md:h-4 md:w-4" />
                              {event.views_count || 0}
                            </span>
                          )}
                          {event.attending_count !== null && event.attending_count > 0 && (
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3 md:h-4 md:w-4" />
                              {event.attending_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 md:gap-2 flex-wrap ml-13 sm:ml-0">
                      <Badge variant="outline" className="capitalize text-xs">{event.visibility}</Badge>
                      <Badge className={`bg-gradient-to-r ${config.color} text-white border-0 text-xs`}>
                        {config.label}
                      </Badge>
                      {canChangeEvent(event) && (
                        <EditRecordButton
                          className="h-7 w-7 md:h-8 md:w-8"
                          label="Edit event"
                          title="Edit Event / Announcement"
                          fields={eventFields}
                          initial={{
                            title: event.title,
                            description: event.description || '',
                            type: event.event_type || 'announcement',
                            visibility: event.visibility || 'company',
                            organization: event.organization_id || '',
                            branch: event.branch_id || '',
                            // Saved and shown exactly as typed, the same as when creating.
                            date: event.event_date ? event.event_date.slice(0, 16) : '',
                            pinned: !!event.is_pinned,
                          }}
                          successMessage="Event updated"
                          onSave={v => handleEditEvent(event, v)}
                        />
                      )}
                      {canChangeEvent(event) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 md:h-8 md:w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteEventId(event.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteEventId} onOpenChange={(open) => !open && setDeleteEventId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Event</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this event? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteEvent} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
