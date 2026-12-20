import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  isReadingConversation, loadMessageSettings, markMentionsRead, mentionToastId, messageFeatureOn, playMessageSound,
} from './messageAlerts';

interface MentionRow {
  id: string;
  message: { conversation_id: string; sender_id: string; content: string | null; created_at: string; is_deleted: boolean | null } | null;
}

const MENTION = 'id, message:messages(conversation_id, sender_id, content, created_at, is_deleted)';

/** Alerts this login, on every dashboard page, when somebody @mentions them, and plays the new-message sound. */
export default function MessageAlertsListener() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const userId = user?.id;
  const isEmployee = user?.role === 'employee';

  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const showMention = async (row: MentionRow, count = 1) => {
      const message = row.message;
      if (!message || message.is_deleted) return;
      const conversationId = message.conversation_id;
      const [{ data: people }, { data: conversation }] = await Promise.all([
        supabase.rpc('get_messaging_profiles', { p_user_ids: [message.sender_id] }),
        supabase.from('conversations').select('name').eq('id', conversationId).maybeSingle(),
      ]);
      if (stopped) return;
      const sender = people?.[0]?.name || 'Someone';
      toast(`${sender} mentioned you${conversation?.name ? ` in ${conversation.name}` : ''}${count > 1 ? ` (${count} mentions)` : ''}`, {
        id: mentionToastId(conversationId),
        description: message.content?.slice(0, 160) || undefined,
        duration: Infinity,
        closeButton: true,
        action: { label: 'Open', onClick: () => navigateRef.current(`/dashboard/messages?conversation=${conversationId}`) },
      });
    };

    /** Mentions that arrived while this person was away. */
    const showMissed = async () => {
      const { data } = await supabase
        .from('message_mentions')
        .select(MENTION)
        .eq('mentioned_user_id', userId)
        .eq('is_read', false)
        .order('created_at', { ascending: false })
        .limit(200);
      const byConversation = new Map<string, MentionRow[]>();
      ((data || []) as unknown as MentionRow[]).forEach(row => {
        if (!row.message || row.message.is_deleted) return;
        const id = row.message.conversation_id;
        byConversation.set(id, [...(byConversation.get(id) || []), row]);
      });
      if (stopped || byConversation.size === 0) return;
      const { data: reads } = await supabase
        .from('conversation_participants')
        .select('conversation_id, last_read_at')
        .eq('user_id', userId)
        .in('conversation_id', [...byConversation.keys()]);
      for (const { conversation_id, last_read_at } of reads || []) {
        const unseen = (byConversation.get(conversation_id) || [])
          .filter(row => !last_read_at || new Date(row.message!.created_at) > new Date(last_read_at));
        if (unseen.length) void showMention(unseen[0], unseen.length);
        else void markMentionsRead(userId, conversation_id); // already read in the chat itself
      }
    };

    const start = async () => {
      let settings: Record<string, string>;
      try {
        settings = await loadMessageSettings();
      } catch (error) {
        console.error('Message alerts could not start:', error);
        return;
      }
      if (stopped || (isEmployee && settings.employee_messaging_enabled !== 'true')) return;
      const sound = messageFeatureOn(settings, 'notification_sound_enabled');

      channel = supabase
        .channel(`message-alerts-${userId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_mentions', filter: `mentioned_user_id=eq.${userId}` },
          async payload => {
            const { data } = await supabase.from('message_mentions').select(MENTION).eq('id', (payload.new as { id: string }).id).maybeSingle();
            const row = data as unknown as MentionRow | null;
            if (stopped || !row?.message || row.message.sender_id === userId) return;
            if (isReadingConversation(row.message.conversation_id)) void markMentionsRead(userId, row.message.conversation_id);
            else void showMention(row);
          });
      if (sound) {
        channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
          if ((payload.new as { sender_id?: string }).sender_id !== userId) playMessageSound();
        });
      }
      channel.subscribe();
      await showMissed();
    };

    void start();
    return () => {
      stopped = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId, isEmployee]);

  return null;
}
