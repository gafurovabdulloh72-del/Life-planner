import { telegramConnectBot, telegramBotStatus, telegramDisconnectBot, telegramSetAi, assistantChat } from '../../lib/handlers.mjs';
import { getToken, readBody, send, withDb, preflight, requireSecret, SECRET } from '../_lib.mjs';
import { makeTg } from './_tg.mjs';
import { makeAi } from './_ai.mjs';

/**
 * Shaxsiy bot endpointlari (bitta funksiya, Hobby reja 12-funksiya limiti uchun).
 * Yo'nalish `op` parametri orqali (vercel.json rewrites):
 *   /api/telegram/connect     -> op=connect     (POST)
 *   /api/telegram/bot-status  -> op=status      (GET)
 *   /api/telegram/disconnect  -> op=disconnect  (POST)
 */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (!requireSecret(res)) return;
  const op = new URL(req.url, 'http://x').searchParams.get('op') || '';
  const token = getToken(req);

  if (op === 'status') {
    if (req.method !== 'GET') return send(res, { status: 405, json: { error: 'GET kerak.' } });
    return send(res, await withDb(db => telegramBotStatus({ db, token, secret: SECRET() })));
  }
  if (op === 'connect') {
    if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
    const body = await readBody(req);
    const origin = process.env.SITE_ORIGIN
      || (req.headers.host ? `https://${req.headers.host}` : 'https://lifeplanneruz.vercel.app');
    return send(res, await withDb(db => telegramConnectBot({ db, token, secret: SECRET(), body, tg: makeTg(), origin })));
  }
  if (op === 'disconnect') {
    if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
    return send(res, await withDb(db => telegramDisconnectBot({ db, token, secret: SECRET(), tg: makeTg() })));
  }
  if (op === 'ai') {
    if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
    const body = await readBody(req);
    return send(res, await withDb(db => telegramSetAi({ db, token, secret: SECRET(), body })));
  }
  if (op === 'assistant') {
    if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
    const body = await readBody(req);
    return send(res, await withDb(db => assistantChat({ db, token, secret: SECRET(), body, ai: makeAi() })));
  }
  send(res, { status: 404, json: { error: 'Noma’lum amal.' } });
}
