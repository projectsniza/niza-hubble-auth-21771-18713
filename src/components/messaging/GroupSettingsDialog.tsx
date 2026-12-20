import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import ConfirmDeleteButton from '@/components/shared/ConfirmDeleteButton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { matchesNameSearch } from '@/lib/nameSearch';
import { changeErrorMessage, updateRecord } from '@/lib/recordChanges';
import type { Conversation, UserProfile } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversation: Conversation;
  members: UserProfile[];
  onChanged: () => void;
}

/** Rename a group chat and add or remove its members. */
export default function GroupSettingsDialog({ open, onOpenChange, conversation, members, onChanged }: Props) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(conversation.name || '');
    setSearch('');
    supabase.from('profiles').select('id, name, email').order('name').then(({ data, error }) => {
      if (error) toast.error('Could not load the list of people');
      setPeople((data || []).map((p) => ({ id: p.id, name: p.name || p.email || 'Team Member' })));
    });
    // Only when the dialog opens, so a background refresh does not undo typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversation.id]);

  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      onChanged();
    } catch (error) {
      toast.error(changeErrorMessage(error, 'Could not save the change'));
    } finally {
      setBusy(false);
    }
  };

  const memberIds = new Set(members.map((m) => m.id));
  const candidates = search.trim()
    ? people.filter((p) => !memberIds.has(p.id) && matchesNameSearch(p.name, search)).slice(0, 20)
    : [];

  const removeMember = async (memberId: string) => {
    const { data, error } = await supabase
      .from('conversation_participants')
      .delete()
      .eq('conversation_id', conversation.id)
      .eq('user_id', memberId)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('This member was not removed: you do not have permission.');
    onChanged();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Group Settings</DialogTitle>
          <DialogDescription>Rename the group or change who is in it.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => updateRecord('conversations', conversation.id, { name: name.trim() }), 'Group renamed');
            }}
          >
            <Label htmlFor="group-name">Group Name</Label>
            <div className="flex gap-2">
              <Input id="group-name" value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" disabled={busy || !name.trim() || name.trim() === conversation.name}>Save</Button>
            </div>
          </form>

          <div className="space-y-2">
            <Label htmlFor="group-add">Add People</Label>
            <Input id="group-add" placeholder="Search by name..." value={search} onChange={(e) => setSearch(e.target.value)} />
            {candidates.map((person) => (
              <div key={person.id} className="flex items-center justify-between text-sm">
                <span>{person.name}</span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => run(async () => {
                    const { error } = await supabase
                      .from('conversation_participants')
                      .insert({ conversation_id: conversation.id, user_id: person.id });
                    if (error) throw error;
                  }, `${person.name} added`)}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />Add
                </Button>
              </div>
            ))}
            {search.trim() && candidates.length === 0 && <p className="text-sm text-muted-foreground">No one else matches.</p>}
          </div>

          <div className="space-y-1">
            <p className="text-sm font-medium">Members ({members.length})</p>
            {members.map((member) => (
              <div key={member.id} className="flex items-center justify-between text-sm min-h-9">
                <span>{member.name}{member.id === user?.id ? ' (you)' : ''}</span>
                {member.id !== user?.id && (
                  <ConfirmDeleteButton
                    className="h-8 w-8"
                    label={`Remove ${member.name}`}
                    title={`Remove ${member.name} from the group?`}
                    description="They will no longer see this conversation. Their messages stay."
                    confirmText="Remove"
                    successMessage={`${member.name} removed`}
                    onConfirm={() => removeMember(member.id)}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
