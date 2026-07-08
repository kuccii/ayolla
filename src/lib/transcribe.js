import { supabase } from './supabase';

export async function transcribeAudio(audioUrl) {
  const { data, error } = await supabase.functions.invoke('deepgram-transcribe', {
    body: { audio_url: audioUrl },
  });

  if (error) throw error;
  return data;
}

export async function sendEmail({ to, subject, body }) {
  const { data, error } = await supabase.functions.invoke('send-email', {
    body: { to, subject, body },
  });

  if (error) throw error;
  return data;
}
