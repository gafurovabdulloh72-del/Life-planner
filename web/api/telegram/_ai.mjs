/**
 * AI mijozi — foydalanuvchining shaxsiy kaliti bilan Claude (Anthropic) API'ga
 * murojaat qiladi. "_" bilan boshlangani uchun Vercel buni alohida funksiya
 * sifatida sanamaydi. Kalit serverda saqlanadi va faqat shu yerda ishlatiladi.
 */
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

export function makeAi() {
  return {
    /**
     * @returns {Promise<{ok:boolean, text?:string, error?:string}>}
     */
    async interpret({ apiKey, model, system, user, maxTokens = 1024 }) {
      try {
        const r = await fetch(ANTHROPIC_URL, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': String(apiKey || ''),
            'anthropic-version': '2023-06-01'
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            system,
            messages: [{ role: 'user', content: String(user || '') }]
          })
        });
        const j = await r.json().catch(() => null);
        if (!r.ok) {
          const msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
          return { ok: false, error: msg };
        }
        const text = ((j && j.content) || [])
          .filter((c) => c && c.type === 'text')
          .map((c) => c.text)
          .join('\n')
          .trim();
        return { ok: true, text };
      } catch {
        return { ok: false, error: 'network' };
      }
    }
  };
}
