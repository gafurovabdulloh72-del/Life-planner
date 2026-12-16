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
    }
  };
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
