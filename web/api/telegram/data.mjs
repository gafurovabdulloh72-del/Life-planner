import { bridgeGetData, bridgePutData } from '../../lib/handlers.mjs';
import { readBody, send, withDb, preflight, requireBridge } from '../_lib.mjs';

/**
 * Ko'prik (bot): chatga bog'langan akkauntning ma'lumotini o'qish/yozish.
 * GET  — ?chatId=... orqali oladi.  PUT/POST — {chatId, data} saqlaydi.
 * BRIDGE_SECRET bilan himoyalangan.
 */
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (!requireBridge(req, res)) return;

  if (req.method === 'GET') {
    const url = new URL(req.url, 'http://x');
    const chatId = url.searchParams.get('chatId');
    const out = await withDb(db => bridgeGetData({ db, body: { chatId } }));
    return send(res, out);
  }
  if (req.method === 'PUT' || req.method === 'POST') {
    const body = await readBody(req);
    const out = await withDb(db => bridgePutData({ db, body }));
    return send(res, out);
  }
  send(res, { status: 405, json: { error: 'GET yoki PUT kerak.' } });
}
