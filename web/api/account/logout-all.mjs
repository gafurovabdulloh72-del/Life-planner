import { logoutAll } from '../../lib/handlers.mjs';
import { getToken, send, withDb, preflight, requireSecret, SECRET } from '../_lib.mjs';

/** Barcha qurilmalardan chiqish — eski tokenlar bekor bo'ladi, yangi token qaytadi. */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
  if (!requireSecret(res)) return;
  const token = getToken(req);
  const out = await withDb(db => logoutAll({ db, token, secret: SECRET() }));
  send(res, out);
}
