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
      return post(botToken, 'setWebhook', { url, secret_token: secret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
    },
    deleteWebhook(botToken) { return post(botToken, 'deleteWebhook', {}); },
    /** Xabar yuboradi. markup — ixtiyoriy inline tugmalar ({inline_keyboard:[...]}). */
    sendMessage(botToken, chatId, text, markup) {
      const payload = { chat_id: chatId, text };
      if (markup && Array.isArray(markup.inline_keyboard) && markup.inline_keyboard.length) payload.reply_markup = markup;
      return post(botToken, 'sendMessage', payload);
    },
    /** Tugma bosilganda qalqib chiquvchi javob (toast). text bo'sh bo'lsa shunchaki yopiladi. */
    answerCallbackQuery(botToken, callbackId, text) {
      return post(botToken, 'answerCallbackQuery', { callback_query_id: callbackId, text: text || '' });
    },
    /** Mavjud xabar matni va tugmalarini tahrirlaydi. markup null bo'lsa tugmalar olib tashlanadi. */
    editMessageText(botToken, chatId, messageId, text, markup) {
      const payload = { chat_id: chatId, message_id: messageId, text };
      payload.reply_markup = (markup && Array.isArray(markup.inline_keyboard) && markup.inline_keyboard.length)
        ? markup : { inline_keyboard: [] };
      return post(botToken, 'editMessageText', payload);
    },
    /** Fayl (masalan ovozli xabar) ni yuklab olib, base64 qaytaradi. */
    async downloadFile(botToken, fileId) {
      try {
        const gf = await fetch(`${TG}${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`);
        const gj = await gf.json();
        if (!gj || !gj.ok || !gj.result?.file_path) return { ok: false };
        const path = gj.result.file_path;
        const dr = await fetch(`https://api.telegram.org/file/bot${botToken}/${path}`);
        if (!dr.ok) return { ok: false };
        const buf = Buffer.from(await dr.arrayBuffer());
        // 20 MB dan katta audio bilan ishlamaymiz.
        if (buf.length > 20 * 1024 * 1024) return { ok: false };
        const ext = (path.split('.').pop() || '').toLowerCase();
        const mime = ext === 'oga' || ext === 'ogg' ? 'audio/ogg'
          : ext === 'mp3' ? 'audio/mpeg' : ext === 'm4a' ? 'audio/mp4'
          : ext === 'wav' ? 'audio/wav' : 'audio/ogg';
        return { ok: true, data: buf.toString('base64'), mime };
      } catch { return { ok: false }; }
    }
  };
}
