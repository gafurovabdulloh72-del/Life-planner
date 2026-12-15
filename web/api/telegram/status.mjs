import { telegramStatus } from '../../lib/handlers.mjs';
import { getToken, send, withDb, preflight, requireSecret, SECRET } from '../_lib.mjs';

/** Dasturda: Telegram ulanganmi. */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'GET') return send(res, { status: 405, json: { error: 'GET kerak.' } });
  if (!requireSecret(res)) return;
  const token = getToken(req);
  const out = await withDb(db => telegramStatus({ db, token, secret: SECRET() }));
  send(res, out);
}
