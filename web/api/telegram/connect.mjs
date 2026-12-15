import { telegramConnectBot } from '../../lib/handlers.mjs';
import { getToken, readBody, send, withDb, preflight, requireSecret, SECRET } from '../_lib.mjs';

const TG = 'https://api.telegram.org/bot';

/** Haqiqiy Telegram mijozi (global fetch orqali). Xatolarni normallashtiradi. */
function makeTg() {
  async function post(botToken, method, payload) {
    try {
      const r = await fetch(`${TG}${botToken}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload || {})
      });
      const j = await r.json();
      return { ok: !!(j && j.ok), description: j && j.description };
    } catch { return { ok: false, description: 'network' }; }
  }
  return {
    async getMe(botToken) {
      try {
        const r = await fetch(`${TG}${botToken}/getMe`);
        const j = await r.json();
        if (!j || !j.ok) return { ok: false, description: j && j.description };
        return { ok: true, username: j.result?.username || '', name: j.result?.first_name || '' };
      } catch { return { ok: false, description: 'network' }; }
    },
    setWebhook(botToken, url, secret) {
      return post(botToken, 'setWebhook', { url, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true });
    },
    deleteWebhook(botToken) { return post(botToken, 'deleteWebhook', {}); },
    sendMessage(botToken, chatId, text) { return post(botToken, 'sendMessage', { chat_id: chatId, text }); }
  };
}

/** Dastur: foydalanuvchining shaxsiy Telegram botini ulaydi (token + webhook). */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
  if (!requireSecret(res)) return;
  const token = getToken(req);
  const body = await readBody(req);
  const origin = process.env.SITE_ORIGIN
    || (req.headers.host ? `https://${req.headers.host}` : 'https://lifeplanneruz.vercel.app');
  const out = await withDb(db => telegramConnectBot({ db, token, secret: SECRET(), body, tg: makeTg(), origin }));
  send(res, out);
}
