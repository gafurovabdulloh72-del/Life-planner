/**
 * AI mijozi — foydalanuvchining shaxsiy kaliti bilan tanlangan provayderga
 * murojaat qiladi: Claude (Anthropic), OpenAI yoki Gemini (Google).
 * "_" bilan boshlangani uchun Vercel buni alohida funksiya sifatida sanamaydi.
 * Kalit serverda saqlanadi va faqat shu yerda ishlatiladi.
 *
 * interpret({ provider, apiKey, model, system, user, audio })
 *   audio (ixtiyoriy): { data: <base64>, mime: 'audio/ogg' } — ovozli xabar.
 * @returns {Promise<{ok:boolean, text?:string, error?:string}>}
 */
export function makeAi() {
  return {
    async interpret(opts) {
      const provider = (opts.provider || 'claude').toLowerCase();
      try {
        if (provider === 'gemini') return await callGemini(opts);
        if (provider === 'openai') return await callOpenai(opts);
        return await callClaude(opts);
      } catch {
        return { ok: false, error: 'network' };
      }
    },
    /**
     * Ovozni ISHONCHLI matnga aylantiradi (dedikatsiya qilingan transkripsiya).
     * transcribe({ provider, apiKey, model, audio, lang }) → {ok, text?|error?}
     * Alohida qadam: avval ovoz matnga aylanadi (o'zbek tili belgisi bilan),
     * keyin matn amal sifatida talqin qilinadi — bu ancha barqaror.
     */
    async transcribe(opts) {
      const provider = (opts.provider || 'claude').toLowerCase();
      if (!opts.audio || !opts.audio.data) return { ok: false, error: 'audio yo‘q' };
      try {
        if (provider === 'gemini') return await geminiTranscribe(opts);
        if (provider === 'openai') return await whisperTranscribe(opts);
        return { ok: false, error: 'Claude ovozni qo‘llamaydi.' };
      } catch {
        return { ok: false, error: 'network' };
      }
    }
  };
}

/* --------------------------- Transkripsiya -------------------------------- */
/** Mime turidan fayl kengaytmasini aniqlaydi (Whisper format'ni nomdan o'qiydi). */
function audioExt(mime) {
  mime = String(mime || '').toLowerCase();
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('ogg') || mime.includes('oga') || mime.includes('opus')) return 'ogg';
  if (mime.includes('m4a') || mime.includes('mp4') || mime.includes('aac')) return 'm4a';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
  return 'webm';
}

/** OpenAI Whisper — o'zbek tili belgisi va to'g'ri fayl kengaytmasi bilan. */
async function whisperTranscribe({ apiKey, audio, lang }) {
  const ext = audioExt(audio.mime);
  const fd = new FormData();
  const bytes = Buffer.from(audio.data, 'base64');
  fd.append('file', new Blob([bytes], { type: audio.mime || 'audio/webm' }), 'voice.' + ext);
  fd.append('model', 'whisper-1');
  fd.append('language', lang || 'uz');       // o'zbek — transkripsiya aniqligini oshiradi
  fd.append('response_format', 'text');
  const tr = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST', headers: { authorization: 'Bearer ' + String(apiKey || '') }, body: fd
  });
  const raw = await tr.text().catch(() => '');
  if (!tr.ok) {
    let msg = raw;
    try { const j = JSON.parse(raw); msg = (j && j.error && j.error.message) || raw; } catch {}
    return { ok: false, error: msg || ('HTTP ' + tr.status) };
  }
  return { ok: true, text: String(raw || '').trim() };
}

/** Gemini — audioni faqat matnga aylantirishga yo'naltirilgan (temp 0, o'zbek). */
async function geminiTranscribe({ apiKey, model, audio, lang }) {
  const m = model && /gemini/i.test(model) ? model : 'gemini-2.5-flash';
  const uz = (lang || 'uz') === 'uz';
  const sys = [
    'Sen nutqni matnga aylantiruvchi vositasasan.',
    uz ? 'Audio o‘zbek tilida (kirill yoki lotin bo‘lishi mumkin).' : '',
    'FAQAT eshitilgan so‘zlarni aynan matn qilib qaytar.',
    'Hech qanday izoh, tarjima, ortiqcha belgi yoki qo‘shimcha gap yozma.',
    'Agar hech qanday nutq eshitilmasa — mutlaqo bo‘sh qaytar.'
  ].filter(Boolean).join(' ');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey || '')}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ role: 'user', parts: [
        { text: 'Quyidagi audioni matnga aylantir:' },
        { inline_data: { mime_type: audio.mime || 'audio/ogg', data: audio.data } }
      ] }],
      generationConfig: { temperature: 0, maxOutputTokens: 1024 }
    })
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) return { ok: false, error: (j && j.error && j.error.message) || ('HTTP ' + r.status) };
  const text = ((j?.candidates?.[0]?.content?.parts) || []).map((p) => p.text || '').join(' ').trim();
  return { ok: true, text };
}

/* ------------------------------- Claude ---------------------------------- */
async function callClaude({ apiKey, model, system, user, audio }) {
  if (audio) return { ok: false, error: 'Claude ovozli xabarni qo‘llamaydi. Gemini yoki OpenAI tanlang.' };
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': String(apiKey || ''), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 1024, system, messages: [{ role: 'user', content: String(user || '') }] })
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) return { ok: false, error: (j && j.error && j.error.message) || ('HTTP ' + r.status) };
  const text = ((j && j.content) || []).filter((c) => c && c.type === 'text').map((c) => c.text).join('\n').trim();
  return { ok: true, text };
}

/* ------------------------------- OpenAI ---------------------------------- */
async function callOpenai({ apiKey, model, system, user, audio }) {
  let userText = String(user || '');
  // Ovozli xabar bo'lsa — avval Whisper orqali matnga aylantiramiz.
  if (audio) {
    const fd = new FormData();
    const bytes = Buffer.from(audio.data, 'base64');
    fd.append('file', new Blob([bytes], { type: audio.mime || 'audio/ogg' }), 'voice.ogg');
    fd.append('model', 'whisper-1');
    const tr = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', headers: { authorization: 'Bearer ' + String(apiKey || '') }, body: fd
    });
    const tj = await tr.json().catch(() => null);
    if (!tr.ok) return { ok: false, error: (tj && tj.error && tj.error.message) || ('transkripsiya HTTP ' + tr.status) };
    userText = 'Foydalanuvchining ovozli xabari (matnga aylantirildi): ' + (tj.text || '') + '\n\n' + userText;
  }
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + String(apiKey || '') },
    body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: userText }] })
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) return { ok: false, error: (j && j.error && j.error.message) || ('HTTP ' + r.status) };
  const text = String(j?.choices?.[0]?.message?.content || '').trim();
  return { ok: true, text };
}

/* ------------------------------- Gemini ---------------------------------- */
async function callGemini({ apiKey, model, system, user, audio }) {
  const parts = [{ text: String(user || '') }];
  if (audio) parts.push({ inline_data: { mime_type: audio.mime || 'audio/ogg', data: audio.data } });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey || '')}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { maxOutputTokens: 1024 }
    })
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) return { ok: false, error: (j && j.error && j.error.message) || ('HTTP ' + r.status) };
  const text = ((j?.candidates?.[0]?.content?.parts) || []).map((p) => p.text || '').join('\n').trim();
  return { ok: true, text };
}
