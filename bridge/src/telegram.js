/** Telegram Bot API — long polling, fayl yuklab olish, xabar yuborish. */

const API = 'https://api.telegram.org';

async function req(cfg, method, body, { timeoutMs = 70_000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`${API}/bot${cfg.telegramToken}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: ctrl.signal
    });
  } catch (e) {
    if (e.name === 'AbortError') throw Object.assign(new Error('Telegram javob bermadi.'), { transient: true });
    throw Object.assign(new Error(`Telegram bilan aloqa yo‘q: ${e.message}`), { transient: true });
  } finally { clearTimeout(timer); }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    const err = new Error(`Telegram ${method} xatosi (${res.status}): ${data.description || 'noma’lum'}`);
    if (res.status === 429 || res.status >= 500) err.transient = true;
    if (res.status === 429) err.retryAfter = data.parameters?.retry_after || 5;
    throw err;
  }
  return data.result;
}

export const getMe = (cfg) => req(cfg, 'getMe', {}, { timeoutMs: 15_000 });

export const getUpdates = (cfg, offset, timeoutSec = 50) =>
  req(cfg, 'getUpdates', {
    offset,
    timeout: timeoutSec,
    allowed_updates: ['message', 'edited_message', 'callback_query']
  }, { timeoutMs: (timeoutSec + 15) * 1000 });

export const sendMessage = (cfg, chatId, text, extra = {}) =>
  req(cfg, 'sendMessage', {
    chat_id: chatId,
    text: String(text).slice(0, 4000),
    link_preview_options: { is_disabled: true },
    ...extra
  }, { timeoutMs: 20_000 });

export const sendChatAction = (cfg, chatId, action = 'typing') =>
  req(cfg, 'sendChatAction', { chat_id: chatId, action }, { timeoutMs: 10_000 }).catch(() => null);

/** Ovozli xabar faylini yuklab oladi. */
export async function downloadFile(cfg, fileId, maxBytes = 25 * 1024 * 1024) {
  const info = await req(cfg, 'getFile', { file_id: fileId }, { timeoutMs: 20_000 });
  if (info.file_size && info.file_size > maxBytes) throw new Error('Ovozli xabar juda katta.');
  const res = await fetch(`${API}/file/bot${cfg.telegramToken}/${info.file_path}`);
  if (!res.ok) throw new Error(`Faylni yuklab bo‘lmadi (${res.status}).`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new Error('Ovozli xabar juda katta.');
  return buf;
}

/** Faqat ruxsat etilgan suhbatlarni o'tkazamiz. */
export function isAllowed(cfg, update) {
  const msg = update.message || update.edited_message || update.callback_query?.message;
  const chatId = String(msg?.chat?.id ?? '');
  return chatId && cfg.allowedChatIds.includes(chatId);
}
