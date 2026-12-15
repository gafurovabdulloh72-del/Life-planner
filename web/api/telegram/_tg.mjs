/**
 * Haqiqiy Telegram mijozi (global fetch orqali). "_" bilan boshlangani uchun
 * Vercel buni alohida funksiya sifatida sanamaydi — umumiy yordamchi.
 */
const TG = 'https://api.telegram.org/bot';

export function makeTg() {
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
