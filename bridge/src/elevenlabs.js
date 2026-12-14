/** ElevenLabs Speech-to-Text — Gemini o'rniga muqobil. */
export async function transcribe(cfg, audio) {
  const form = new FormData();
  form.append('model_id', cfg.elevenModel || 'scribe_v1');
  form.append('language_code', 'uzb');
  form.append('file', new Blob([audio.buffer], { type: audio.mimeType || 'audio/ogg' }), 'voice.ogg');
  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: { 'xi-api-key': cfg.elevenKey },
    body: form
  });
  const txt = await res.text();
  if (!res.ok) throw new Error(`ElevenLabs xatosi (${res.status}): ${txt.slice(0, 300)}`);
  const data = JSON.parse(txt);
  return String(data.text || '').trim();
}
