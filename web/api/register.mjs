import { register } from '../lib/handlers.mjs';
import { readBody, send, withDb, preflight, requireSecret, SECRET } from './_lib.mjs';

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
  if (!requireSecret(res)) return;
  const body = await readBody(req);
  const out = await withDb(db => register({ db, body, secret: SECRET() }));
  send(res, out);
}
