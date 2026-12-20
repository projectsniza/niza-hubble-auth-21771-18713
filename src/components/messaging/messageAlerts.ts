import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

/** A switch from message_settings. Only an explicit "false" turns a feature off. */
export const messageFeatureOn = (settings: Record<string, string>, key: string) => settings[key] !== 'false';

export async function loadMessageSettings(): Promise<Record<string, string>> {
  const { data, error } = await supabase.from('message_settings').select('setting_key, setting_value');
  if (error) throw error;
  return Object.fromEntries((data || []).map(s => [
    s.setting_key,
    typeof s.setting_value === 'string' ? s.setting_value : JSON.stringify(s.setting_value).replace(/"/g, ''),
  ]));
}

// The conversation on screen, so nobody is alerted about a chat they are looking at.
let openConversationId: string | null = null;
export const setOpenConversation = (id: string | null) => { openConversationId = id; };
export const isReadingConversation = (id: string) => openConversationId === id && !document.hidden;

export const mentionToastId = (conversationId: string) => `mention-${conversationId}`;

/** The conversation has been opened: its mentions are seen. */
export async function markMentionsRead(userId: string, conversationId: string) {
  toast.dismiss(mentionToastId(conversationId));
  const { data } = await supabase
    .from('message_mentions')
    .select('id, messages!inner(conversation_id)')
    .eq('mentioned_user_id', userId)
    .eq('is_read', false)
    .eq('messages.conversation_id', conversationId);
  if (data?.length) {
    await supabase.from('message_mentions').update({ is_read: true }).in('id', data.map(m => m.id));
  }
}

let audio: AudioContext | null = null;
let lastPlayed = 0;

/** A short two-note chime. Browsers keep it silent until the user has clicked somewhere on the page. */
export function playMessageSound() {
  if (Date.now() - lastPlayed < 1500) return;
  lastPlayed = Date.now();
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const start = audio.currentTime + 0.02;
    [880, 1175].forEach((frequency, i) => {
      const note = audio!.createOscillator();
      const volume = audio!.createGain();
      const at = start + i * 0.12;
      note.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.15, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
      note.connect(volume).connect(audio!.destination);
      note.start(at);
      note.stop(at + 0.26);
    });
  } catch (error) {
    console.warn('Message sound could not be played:', error);
  }
}
