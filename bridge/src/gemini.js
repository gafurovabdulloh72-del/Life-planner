/** Gemini API bilan ishlash: ovozni matnga o'girish va matnni amallarga aylantirish. */

const JSON_HEADERS = { 'content-type': 'application/json' };

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/** 429 va 5xx uchun qayta urinish: bepul tarifda daqiqada so'rov soni cheklangan. */
async function withRetry(fn, { tries = 4 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); }
    catch (e) {
      last = e;
      if (!e.retryable || i === tries - 1) throw e;
      await sleep(e.retryAfterMs ?? Math.min(30_000, 1500 * 2 ** i));
    }
  }
  throw last;
}

async function callOnce(cfg, model, body, { timeoutMs = 120_000 } = {}) {
  const url = `https://${cfg.geminiHost}/v1beta/models/${model}:generateContent`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-goog-api-key': cfg.geminiKey },
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
  } catch (e) {
    const err = new Error(e.name === 'AbortError'
      ? 'Gemini javob bermadi (vaqt tugadi).'
      : `Gemini bilan aloqa uzildi: ${e.message}`);
    err.retryable = e.name !== 'AbortError';
    throw err;
  } finally { clearTimeout(timer); }

  const txt = await res.text();
  if (!res.ok) {
    let msg = txt.slice(0, 400);
    try { msg = JSON.parse(txt).error?.message || msg; } catch {}
    const err = new Error(`Gemini xatosi (${res.status}): ${msg}`);
    if (res.status === 429 || res.status >= 500) {
      err.retryable = true;
      const m = /retry in ([\d.]+)s/i.exec(msg);
      if (m) err.retryAfterMs = Math.ceil(parseFloat(m[1]) * 1000) + 500;
    }
    throw err;
  }
  let data;
  try { data = JSON.parse(txt); } catch { throw new Error('Gemini javobi JSON emas.'); }
  const cand = data.candidates?.[0];
  const parts = cand?.content?.parts || [];
  const text = parts.map(p => p.text).filter(Boolean).join('').trim();
  if (!text) {
    const why = cand?.finishReason || data.promptFeedback?.blockReason || 'sabab noma’lum';
    const err = new Error(`Gemini bo‘sh javob qaytardi (${why}).`);
    if (why === 'MAX_TOKENS' || why === 'RECITATION') err.retryable = true;
    throw err;
  }
  return text;
}

const call = (cfg, model, body, opts) => withRetry(() => callOnce(cfg, model, body, opts));

/** Ovozli xabarni matnga o'giradi. audio: {buffer, mimeType} */
export async function transcribe(cfg, audio) {
  const prompt = [
    'Bu ovozli xabarni so‘zma-so‘z yozib ber.',
    'Asosiy til — o‘zbek tili (lotin alifbosida yoz).',
    'Rus yoki ingliz so‘zlari aralashsa, ularni o‘z holicha qoldir.',
    'Faqat matnning o‘zini qaytar: izoh, tirnoq yoki vaqt belgisi qo‘shma.',
    'Hech narsa eshitilmasa, bo‘sh satr qaytar.'
  ].join(' ');
  return call(cfg, cfg.transcribeModel, {
    contents: [{
      role: 'user',
      parts: [
        { text: prompt },
        { inlineData: { mimeType: audio.mimeType || 'audio/ogg', data: audio.buffer.toString('base64') } }
      ]
    }],
    generationConfig: { temperature: 0, maxOutputTokens: 2048 }
  });
}

/**
 * Gemini'dan JSON kutadigan chaqiruv.
 * Diqqat: Gemini'ning `responseSchema` imkoniyati bizning katta, ko'p ixtiyoriy
 * maydonli sxemamizda javob bermay qolgani uchun ishlatilmaydi — shakl
 * ko'rsatmaning o'zida tasvirlangan, natija esa interpret.js da normallashtiriladi.
 */
export async function generateJson(cfg, { system, user, model, temperature = 0 }) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: {
      temperature,
      maxOutputTokens: 4096,
      responseMimeType: 'application/json'
    }
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const text = await call(cfg, model || cfg.interpretModel, body);
  try { return JSON.parse(text); }
  catch (e) { throw new Error(`Gemini noto‘g‘ri JSON qaytardi: ${text.slice(0, 200)}`); }
}
