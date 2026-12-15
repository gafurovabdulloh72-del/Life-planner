import { telegramLinkCode } from '../../lib/handlers.mjs';
import { getToken, send, withDb, preflight, requireSecret, SECRET } from '../_lib.mjs';

/** Dasturda: Telegramni ulash uchun bir martalik kod yaratish. */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
  if (!requireSecret(res)) return;
  const token = getToken(req);
  const out = await withDb(db => telegramLinkCode({ db, token, secret: SECRET() }));
  send(res, out);
}
