import { telegramLinkCode, telegramStatus, telegramUnlink } from '../../lib/handlers.mjs';
import { getToken, send, withDb, preflight, requireSecret, SECRET } from '../_lib.mjs';

/**
 * Ko'prik (shared bot) orqali ulash endpointlari — bitta funksiya (Hobby limiti).
 * Yo'nalish `op` parametri orqali (vercel.json rewrites):
 *   /api/telegram/link-code -> op=code    (POST)
 *   /api/telegram/status    -> op=status  (GET)
 *   /api/telegram/unlink    -> op=unlink  (POST)
 */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (!requireSecret(res)) return;
  const op = new URL(req.url, 'http://x').searchParams.get('op') || '';
  const token = getToken(req);

  if (op === 'code') {
    if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
    return send(res, await withDb(db => telegramLinkCode({ db, token, secret: SECRET() })));
  }
  if (op === 'status') {
    if (req.method !== 'GET') return send(res, { status: 405, json: { error: 'GET kerak.' } });
    return send(res, await withDb(db => telegramStatus({ db, token, secret: SECRET() })));
  }
  if (op === 'unlink') {
    if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
    return send(res, await withDb(db => telegramUnlink({ db, token, secret: SECRET() })));
  }
  send(res, { status: 404, json: { error: 'Noma’lum amal.' } });
}
