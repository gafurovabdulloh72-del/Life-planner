import { adminUsers } from '../lib/handlers.mjs';
import { getToken, send, withDb, preflight, requireSecret, SECRET, ADMIN_EMAIL } from './_lib.mjs';

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'GET') return send(res, { status: 405, json: { error: 'GET kerak.' } });
  if (!requireSecret(res)) return;
  const token = getToken(req);
  const out = await withDb(db => adminUsers({ db, token, secret: SECRET(), adminEmail: ADMIN_EMAIL() }));
  send(res, out);
}
