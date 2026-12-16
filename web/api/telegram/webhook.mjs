import { telegramBotWebhook } from '../../lib/handlers.mjs';
import { readBody, send, withDb, preflight } from '../_lib.mjs';
import { makeTg } from './_tg.mjs';
import { makeAi } from './_ai.mjs';

/**
 * Telegram webhook. Token orqali EMAS — x-telegram-bot-api-secret-token
 * sarlavhasi orqali botni aniqlaydi. Har doim 200 qaytaradi.
 */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
  const headerSecret = req.headers['x-telegram-bot-api-secret-token'] || '';
  const body = await readBody(req);
  const out = await withDb(db => telegramBotWebhook({ db, body, headerSecret, tg: makeTg(), ai: makeAi() }));
  send(res, out);
}
