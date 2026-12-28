import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { changeErrorMessage, updateRecord } from '@/lib/recordChanges';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { fetchInBatches } from '@/lib/supabasePagination';
import type { Message, Attachment, UserProfile } from '../types';

// How many of the newest messages load first, and how many more "Show earlier messages" adds.
const PAGE = 500;

export function useMessages(conversationId: string | null) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [pinnedMessages, setPinnedMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const wantedRef = useRef(PAGE);
  const requestRef = useRef(0);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const fetchMessages = useCallback(async () => {
    if (!conversationId) return;
    const request = ++requestRef.current;
    const stale = () => request !== requestRef.current;

    try {
      const conversationMessages = () => supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .eq('is_deleted', false);

      // Newest first, a page at a time, so a long chat always shows its latest messages.
      const wanted = wantedRef.current;
      const loadNewest = async () => {
        const pages = await Promise.all(Array.from({ length: wanted / PAGE }, async (_, i) => {
          const { data, error } = await conversationMessages()
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(i * PAGE, (i + 1) * PAGE - 1);
          if (error) throw error;
          return data || [];
        }));
        return pages.flat();
      };
      const [newest, pinnedRes] = await Promise.all([loadNewest(), conversationMessages().eq('is_pinned', true)]);
      if (pinnedRes.error) throw pinnedRes.error;

      // Pinned messages stay available however old they are. The map also drops a row that moved between pages.
      const loadedIds = new Set(newest.map(m => m.id));
      const msgs = [...new Map([...newest, ...(pinnedRes.data || [])].map(m => [m.id, m])).values()]
        .sort((a, b) => a.created_at.localeCompare(b.created_at));

      const senderIds = [...new Set(msgs.map(m => m.sender_id))];

      // Parallel fetch profiles, roles, and reply messages
      const replyIds = [...new Set(msgs.flatMap(m => (m.reply_to_id ? [m.reply_to_id] : [])))];

      const [profilesResult, rolesResult, replyResult] = await Promise.all([
        supabase.rpc('get_messaging_profiles', { p_user_ids: senderIds }),
        supabase.from('user_roles').select('user_id, role').in('user_id', senderIds),
        fetchInBatches<string, (typeof msgs)[number]>(replyIds, async ids => {
          const { data, error } = await supabase.from('messages').select('*').in('id', ids);
          if (error) throw error;
          return data || [];
        }),
      ]);
      if (stale()) return;

      const profileMap = new Map(profilesResult.data?.map(p => [p.id, p]) || []);
      const roleMap = new Map(rolesResult.data?.map(r => [r.user_id, r.role]) || []);

      const replyMap = new Map(
        replyResult.map(m => [
          m.id,
          {
            ...m,
            is_edited: m.is_edited ?? false,
            is_deleted: m.is_deleted ?? false,
            is_pinned: m.is_pinned ?? false,
            pinned_by: m.pinned_by ?? null,
            pinned_at: m.pinned_at ?? null,
            reply_to_id: m.reply_to_id ?? null,
            attachments: m.attachments as unknown as Attachment[] | null,
            sender: {
              id: m.sender_id,
              ...profileMap.get(m.sender_id),
              role: roleMap.get(m.sender_id),
            } as UserProfile,
          },
        ])
      );

      const enrichedMsgs: Message[] = msgs.map(m => ({
        ...m,
        is_edited: m.is_edited ?? false,
        is_deleted: m.is_deleted ?? false,
        is_pinned: m.is_pinned ?? false,
        pinned_by: m.pinned_by ?? null,
        pinned_at: m.pinned_at ?? null,
        reply_to_id: m.reply_to_id ?? null,
        attachments: m.attachments as unknown as Attachment[] | null,
        sender: {
          id: m.sender_id,
          ...profileMap.get(m.sender_id),
          role: roleMap.get(m.sender_id),
        } as UserProfile,
        reply_to: m.reply_to_id ? replyMap.get(m.reply_to_id) : null,
      }));

      setMessages(enrichedMsgs.filter(m => loadedIds.has(m.id)));
      setHasOlder(newest.length >= wanted);
      setPinnedMessages(enrichedMsgs.filter(m => m.is_pinned));

      // Mark as read (fire and forget)
      supabase
        .from('conversation_participants')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .eq('user_id', user?.id)
        .then(() => {});
    } catch (error) {
      console.error('Error fetching messages:', error);
      if (!stale()) toast.error('Messages could not be loaded. Check your connection and try again.', { id: 'messages-load' });
    } finally {
      if (!stale()) setLoading(false);
    }
  }, [conversationId, user?.id]);

  const loadOlder = useCallback(() => {
    wantedRef.current += PAGE;
    return fetchMessages();
  }, [fetchMessages]);

  const sendMessage = useCallback(
    async (
      content: string,
      attachments: Attachment[] = [],
      replyToId?: string,
      mentionedUserIds: string[] = []
    ) => {
      if (!conversationId || !user?.id) return false;

      setSending(true);
      try {
        const messageType =
          attachments.length > 0
            ? attachments.some(a => a.type.startsWith('image/'))
              ? 'image'
              : 'file'
            : 'text';

        const { data: newMessage, error } = await supabase
          .from('messages')
          .insert({
            conversation_id: conversationId,
            sender_id: user.id,
            content: content.trim() || null,
            message_type: messageType,
            attachments: attachments.length > 0 ? (attachments as unknown as any) : null,
            reply_to_id: replyToId || null,
          })
          .select()
          .single();

        if (error) throw error;

        // Insert mentions
        if (mentionedUserIds.length > 0 && newMessage) {
          const { error: mentionError } = await supabase.from('message_mentions').insert(
            mentionedUserIds.map(uid => ({
              message_id: newMessage.id,
              mentioned_user_id: uid,
            }))
          );
          if (mentionError) toast.error('Message sent, but the people you mentioned could not be alerted');
        }

        // Update conversation updated_at
        await supabase
          .from('conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversationId);

        return (newMessage as unknown as Message) || true;
      } catch (error: unknown) {
        const msg = changeErrorMessage(error, 'Failed to send message');
        toast.error(msg);
        return false;
      } finally {
        setSending(false);
      }
    },
    [conversationId, user?.id]
  );

  const togglePin = useCallback(
    async (messageId: string, pinned: boolean) => {
      if (!user?.id) return;

      try {
        await updateRecord('messages', messageId, {
            is_pinned: pinned,
            pinned_by: pinned ? user.id : null,
            pinned_at: pinned ? new Date().toISOString() : null,
          });

        toast.success(pinned ? 'Message pinned' : 'Message unpinned');
        fetchMessages();
      } catch (error) {
        toast.error('Failed to update pin');
      }
    },
    [user?.id, fetchMessages]
  );

  const searchMessages = useCallback(
    async (query: string): Promise<Message[]> => {
      if (!conversationId || !query.trim()) return [];

      try {
        const { data } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', conversationId)
          .eq('is_deleted', false)
          .ilike('content', `%${query}%`)
          .order('created_at', { ascending: false })
          .limit(50);

        return (data || []).map(m => ({
          ...m,
          is_edited: m.is_edited ?? false,
          is_deleted: m.is_deleted ?? false,
          is_pinned: m.is_pinned ?? false,
          pinned_by: m.pinned_by ?? null,
          pinned_at: m.pinned_at ?? null,
          reply_to_id: m.reply_to_id ?? null,
          attachments: m.attachments as unknown as Attachment[] | null,
        }));
      } catch (error) {
        console.error('Error searching messages:', error);
        return [];
      }
    },
    [conversationId]
  );

  // Realtime subscription
  useEffect(() => {
    if (!conversationId) return;

    // Reset state immediately for snappy switching
    setMessages([]);
    setPinnedMessages([]);
    setLoading(true);
    setHasOlder(false);
    wantedRef.current = PAGE;

    fetchMessages();

    channelRef.current = supabase
      .channel(`messages-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          fetchMessages();
        }
      )
      .subscribe();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [conversationId, fetchMessages]);

  return {
    messages,
    pinnedMessages,
    loading,
    sending,
    fetchMessages,
    hasOlder,
    loadOlder,
    sendMessage,
    togglePin,
    searchMessages,
  };
}
