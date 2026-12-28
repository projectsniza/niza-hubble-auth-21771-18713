import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { markMentionsRead, messageFeatureOn, setOpenConversation } from './messageAlerts';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MessageSquare, ClipboardList } from 'lucide-react';
import { NizaLoaderInline } from '@/components/ui/niza-loader';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

import ConversationList from './ConversationList';
import ChatArea from './ChatArea';
import NewConversationDialog from './NewConversationDialog';
import ActionItemsPanel from './ActionItemsPanel';
import RaiseActionItemDialog from './RaiseActionItemDialog';
import ActionRequiredPopup from './ActionRequiredPopup';
import { useConversations } from './hooks/useConversations';
import { useMessages } from './hooks/useMessages';
import { usePresence } from './hooks/usePresence';
import { useActionItems, ACTION_MODULES } from './hooks/useActionItems';
import type { Conversation, UserProfile } from './types';


export default function MessagingPanel() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(() => searchParams.get('conversation'));
  const [newDmOpen, setNewDmOpen] = useState(false);
  const [newChatInitialTab, setNewChatInitialTab] = useState<'dm' | 'group'>('dm');
  const [participants, setParticipants] = useState<UserProfile[]>([]);
  const [participantsVersion, setParticipantsVersion] = useState(0);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    id: string;
    content: string | null;
    senderId: string;
  } | null>(null);

  const { conversations, loading: convoLoading, fetchConversations, initializeOrgChat, createDirectMessage, createGroupConversation, deleteConversation } =
    useConversations();

  const { messages, pinnedMessages, loading: msgLoading, sending, sendMessage, togglePin, fetchMessages, hasOlder, loadOlder } =
    useMessages(selectedConversationId);

  const { typingUsers, setTyping } = usePresence(selectedConversationId);

  const { items: actionItems, myOpenItems, createActionItem, updateStatus } =
    useActionItems(selectedConversationId);

  const openActionCount = actionItems.filter(i => i.status !== 'closed').length;


  const showTyping = messageFeatureOn(settings, 'typing_indicators_enabled');
  const isEmployee = user?.role === 'employee';
  const canUseMessaging = !isEmployee || settings['employee_messaging_enabled'] === 'true';

  // Fetch settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data, error } = await supabase.from('message_settings').select('*');
        if (error) {
          console.error('Error fetching settings:', error);
          setSettings({ employee_messaging_enabled: 'false' });
        } else {
          const settingsMap: Record<string, string> = {};
          data?.forEach(s => {
            settingsMap[s.setting_key] =
              typeof s.setting_value === 'string'
                ? s.setting_value
                : JSON.stringify(s.setting_value).replace(/"/g, '');
          });
          setSettings(settingsMap);
        }
      } catch (error) {
        console.error('Error fetching settings:', error);
        setSettings({ employee_messaging_enabled: 'false' });
      } finally {
        setSettingsLoaded(true);
      }
    };

    if (user) {
      fetchSettings();
    }
  }, [user]);

  // "Open" on a mention alert leads here with ?conversation=...
  useEffect(() => {
    const requested = searchParams.get('conversation');
    if (!requested) return;
    setSelectedConversationId(requested);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // While a chat is on screen its mentions count as seen.
  useEffect(() => {
    if (!user?.id || !selectedConversationId || !canUseMessaging) return;
    const seen = () => {
      setOpenConversation(selectedConversationId);
      if (!document.hidden) void markMentionsRead(user.id, selectedConversationId);
    };
    seen();
    document.addEventListener('visibilitychange', seen);
    return () => {
      document.removeEventListener('visibilitychange', seen);
      setOpenConversation(null);
    };
  }, [user?.id, selectedConversationId, canUseMessaging]);

  // Initialize org chat and select it by default
  useEffect(() => {
    const init = async () => {
      if (settingsLoaded && canUseMessaging && user) {
        const orgChatId = await initializeOrgChat();
        if (orgChatId && !selectedConversationId) {
          setSelectedConversationId(orgChatId);
        }
        await fetchConversations();
      }
    };
    init();
  }, [settingsLoaded, canUseMessaging, user, initializeOrgChat, fetchConversations, selectedConversationId]);

  // Fetch participants for selected conversation
  useEffect(() => {
    const fetchParticipants = async () => {
      if (!selectedConversationId) return;

      try {
        const { data: participantData } = await supabase
          .from('conversation_participants')
          .select('user_id')
          .eq('conversation_id', selectedConversationId);

        const userIds = participantData?.map(p => p.user_id) || [];

        const { data: profiles } = await supabase
          .rpc('get_messaging_profiles', { p_user_ids: userIds });

        const { data: roles } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', userIds);

        const roleMap = new Map(roles?.map(r => [r.user_id, r.role]) || []);

        const enrichedParticipants: UserProfile[] = (profiles || []).map(p => ({
          id: p.id,
          name: p.name,
          email: p.email,
          role: roleMap.get(p.id),
        }));

        setParticipants(enrichedParticipants);
      } catch (error) {
        console.error('Error fetching participants:', error);
      }
    };

    fetchParticipants();
  }, [selectedConversationId, participantsVersion]);

  const handleSendMessage = useCallback(
    async (content: string, attachments: any[] = [], replyToId?: string, mentions?: string[]) => {
      const result = await sendMessage(content, attachments, replyToId, mentions);
      if (result) {
        // Fire and forget - don't block input clearing
        fetchConversations();
      }
      return result;
    },
    [sendMessage, fetchConversations]
  );

  const handleOpenNewChat = useCallback((tab: 'dm' | 'group' = 'dm') => {
    setNewChatInitialTab(tab);
    setNewDmOpen(true);
  }, []);

  const handleCreateDM = useCallback(
    async (targetUserId: string) => {
      const conversationId = await createDirectMessage(targetUserId);
      if (conversationId) {
        setSelectedConversationId(conversationId);
        toast.success('Conversation started');
      }
      return conversationId;
    },
    [createDirectMessage]
  );

  const handleCreateGroup = useCallback(
    async (groupName: string, participantUserIds: string[]) => {
      const conversationId = await createGroupConversation(groupName, participantUserIds);
      if (conversationId) {
        setSelectedConversationId(conversationId);
        toast.success(`Group "${groupName}" created`);
      } else {
        toast.error('The group could not be created');
      }
      return conversationId;
    },
    [createGroupConversation]
  );

  const handleDeleteConversation = useCallback(
    async (conversationId: string) => {
      const result = await deleteConversation(conversationId);
      if (result) {
        if (selectedConversationId === conversationId) {
          setSelectedConversationId(null);
        }
        toast.success('Conversation deleted');
      }
      return result;
    },
    [deleteConversation, selectedConversationId]
  );

  const selectedConversation: Conversation | null =
    conversations.find(c => c.id === selectedConversationId) || null;

  if (!settingsLoaded) {
    return (
      <Card className="h-[calc(100vh-12rem)] flex items-center justify-center">
        <NizaLoaderInline />
      </Card>
    );
  }

  if (!canUseMessaging) {
    return (
      <Card className="h-[calc(100vh-12rem)] flex items-center justify-center p-8">
        <div className="text-center">
          <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Messaging Disabled</h3>
          <p className="text-muted-foreground">
            Messaging is currently disabled for employees. Please contact your administrator.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <>
      {selectedConversation && (
        <div className="flex justify-end mb-2">
          <Button
            variant={actionsOpen ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActionsOpen(v => !v)}
          >
            <ClipboardList className="h-4 w-4 mr-2" />
            Action Items
            {openActionCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {openActionCount}
              </Badge>
            )}
          </Button>
        </div>
      )}

      <div className="h-[calc(100vh-12rem)] flex border rounded-xl overflow-hidden bg-card shadow-sm">
        <ConversationList
          conversations={conversations}
          selectedId={selectedConversationId}
          onSelect={setSelectedConversationId}
          onNewDM={() => handleOpenNewChat('dm')}
          onNewGroup={messageFeatureOn(settings, 'allow_group_chats') ? () => handleOpenNewChat('group') : undefined}
          onDeleteConversation={handleDeleteConversation}
          loading={convoLoading}
        />

        <ChatArea
          conversation={selectedConversation}
          messages={messages}
          pinnedMessages={pinnedMessages}
          loading={msgLoading}
          hasOlder={hasOlder}
          onLoadOlder={loadOlder}
          sending={sending}
          typingUsers={showTyping ? typingUsers : []}
          onTyping={showTyping ? setTyping : undefined}
          participants={participants}
          actionItems={actionItems}
          onSendMessage={handleSendMessage}
          onTogglePin={togglePin}
          onMessageEdited={() => {
            fetchMessages();
            fetchConversations();
          }}
          onGroupChanged={() => {
            setParticipantsVersion(v => v + 1);
            fetchConversations();
          }}
          settings={settings}
          onRaiseAction={msg => {
            setActionMessage({ id: msg.id, content: msg.content, senderId: msg.sender_id });
            setRaiseOpen(true);
          }}
        />

        {actionsOpen && selectedConversation && (
          <ActionItemsPanel
            items={actionItems}
            participants={participants}
            onRaise={() => setRaiseOpen(true)}
            onUpdateStatus={updateStatus}
            onClose={() => setActionsOpen(false)}
          />
        )}
      </div>

      <RaiseActionItemDialog
        open={raiseOpen}
        onOpenChange={open => {
          setRaiseOpen(open);
          if (!open) setActionMessage(null);
        }}
        participants={participants.filter(p => p.id !== user?.id)}
        defaultAssignee={actionMessage?.senderId !== user?.id ? actionMessage?.senderId : undefined}
        quotedMessage={actionMessage?.content ?? null}
        onSubmit={async payload => {
          if (!selectedConversationId) return false;
          const mod = ACTION_MODULES.find(m => m.key === payload.moduleKey) || ACTION_MODULES[0];
          return createActionItem({
            conversation_id: selectedConversationId,
            message_id: actionMessage?.id ?? null,
            assigned_to: payload.assigned_to,
            title: payload.title,
            details: payload.details,
            module: mod,
            reference_date: payload.reference_date,
            due_date: payload.due_date,
          });
        }}
      />


      <NewConversationDialog
        open={newDmOpen}
        onOpenChange={setNewDmOpen}
        onCreateDM={handleCreateDM}
        mode={newChatInitialTab}
        onCreateGroup={handleCreateGroup}
      />
    </>
  );

}
