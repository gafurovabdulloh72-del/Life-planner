/**
 * Vercel funksiyalari uchun umumiy yordamchilar.
 * "_" bilan boshlangan fayl Vercel'da endpoint sifatida yo'naltirilmaydi.
 */
import { openDb } from '../lib/db.mjs';

export const SECRET = () => process.env.AUTH_SECRET || '';
export const ADMIN_EMAIL = () => process.env.ADMIN_EMAIL || '';

/** So'rov tanasini o'qiydi (Vercel allaqachon JSON parse qilган bo'lsa — o'shani). */
export async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    return typeof req.body === 'string' ? safeParse(req.body) : req.body;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  return safeParse(Buffer.concat(chunks).toString('utf8'));
}
function safeParse(s) { try { return JSON.parse(s); } catch { return {}; } }

/** Authorization: Bearer <token> dan tokenni ajratadi. */
export function getToken(req) {
  const h = req.headers['authorization'] || req.headers['Authorization'] || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

/** JSON javob yuboradi (CORS bilan — ilova va sayt uchun). */
export function send(res, { status, json }) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type, authorization');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.end(JSON.stringify(json));
}

/** CORS preflight bo'lsa javob beradi va true qaytaradi. */
export function preflight(req, res) {
  if (req.method === 'OPTIONS') { send(res, { status: 204, json: {} }); return true; }
  return false;
}

/** Baza ochib funksiyaga beradi. */
export async function withDb(fn) {
  const db = await openDb();
  try { return await fn(db); } finally { if (db.close) db.close(); }
}

/** AUTH_SECRET yo'q bo'lsa aniq xato — sukut bilan ishlamasin. */
export function requireSecret(res) {
  if (!SECRET()) { send(res, { status: 500, json: { error: 'Server sozlanmagan: AUTH_SECRET yo‘q.' } }); return false; }
  return true;
}
