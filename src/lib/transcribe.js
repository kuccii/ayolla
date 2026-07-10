import { supabase } from './supabase';

export async function transcribeAudio(audioUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  try {
    const { data, error } = await supabase.functions.invoke('deepgram-transcribe', {
      body: { audio_url: audioUrl },
      signal: controller.signal,
    });

    if (error) throw new Error(error.message || 'Transcription failed');
    if (data?.error) throw new Error(data.error);
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendEmail({ to, subject, body }) {
  const { data, error } = await supabase.functions.invoke('send-email', {
    body: { to, subject, body },
  });

  if (error) throw error;
  return data;
}