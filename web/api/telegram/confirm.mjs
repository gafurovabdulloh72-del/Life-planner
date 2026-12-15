import { telegramConfirm } from '../../lib/handlers.mjs';
import { readBody, send, withDb, preflight, requireBridge } from '../_lib.mjs';

/** Ko'prik (bot): foydalanuvchi bergan kodni chatga bog'laydi. BRIDGE_SECRET bilan. */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return send(res, { status: 405, json: { error: 'POST kerak.' } });
  if (!requireBridge(req, res)) return;
  const body = await readBody(req);
  const out = await withDb(db => telegramConfirm({ db, body }));
  send(res, out);
}
