import { telegramDisconnectBot } from '../../lib/handlers.mjs';
import { getToken, send, withDb, preflight, requireSecret, SECRET } from '../_lib.mjs';

const TG = 'https://api.telegram.org/bot';

/** Haqiqiy Telegram mijozi (global fetch orqali). */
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
    getMe() { return Promise.resolve({ ok: false }); },
    setWebhook(botToken, url, secret) {
      return post(botToken, 'setWebhook', { url, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true });
    },
    deleteWebhook(botToken) { return post(botToken, 'deleteWebhook', {}); },
    sendMessage(botToken, chatId, text) { return post(botToken, 'sendMessage', { chat_id: chatId, text }); }
  };
}

/** Dastur: shaxsiy botni uzadi (webhook o'chadi, token o'chadi). */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
  if (!requireSecret(res)) return;
  const token = getToken(req);
  const out = await withDb(db => telegramDisconnectBot({ db, token, secret: SECRET(), tg: makeTg() }));
  send(res, out);
}
