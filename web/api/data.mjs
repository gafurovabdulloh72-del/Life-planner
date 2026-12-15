import { getData, putData } from '../lib/handlers.mjs';
import { readBody, getToken, send, withDb, preflight, requireSecret, SECRET } from './_lib.mjs';

/** GET — serverdagi ma'lumotni olish; PUT/POST — saqlash. */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (!requireSecret(res)) return;
  const token = getToken(req);
  if (req.method === 'GET') {
    const out = await withDb(db => getData({ db, token, secret: SECRET() }));
    return send(res, out);
  }
  if (req.method === 'PUT' || req.method === 'POST') {
    const body = await readBody(req);
    const out = await withDb(db => putData({ db, body, token, secret: SECRET() }));
    return send(res, out);
  }
  send(res, { status: 405, json: { error: 'GET yoki PUT kerak.' } });
}
