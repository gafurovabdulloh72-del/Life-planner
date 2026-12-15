/**
 * Autentifikatsiya yordamchilari — tashqi kutubxonasiz, faqat Node crypto.
 * Parol: scrypt + tasodifiy tuz. Token: HMAC-SHA256 bilan imzolangan.
 */
import crypto from 'node:crypto';

const SCRYPT_N = 16384, KEYLEN = 32;

/** Parolni xavfsiz saqlash uchun hash qiladi: "scrypt$N$tuz$hash" (hex). */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(password), salt, KEYLEN, { N: SCRYPT_N });
  return ['scrypt', SCRYPT_N, salt.toString('hex'), key.toString('hex')].join('$');
}

/** Kiritilgan parol saqlangan hashga mos keladimi (vaqtga bardoshli solishtirish). */
export function verifyPassword(password, stored) {
  try {
    const [algo, nStr, saltHex, hashHex] = String(stored).split('$');
    if (algo !== 'scrypt') return false;
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const key = crypto.scryptSync(String(password), salt, expected.length, { N: +nStr });
    return key.length === expected.length && crypto.timingSafeEqual(key, expected);
  } catch { return false; }
}

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const unb64u = (str) => Buffer.from(str, 'base64url');

/** Sessiya tokeni yasaydi: imzolangan {uid, exp}. */
export function signToken(payload, secret, ttlSeconds = 60 * 60 * 24 * 30) {
  if (!secret) throw new Error('AUTH_SECRET sozlanmagan.');
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const data = b64u(JSON.stringify(body));
  const sig = b64u(crypto.createHmac('sha256', secret).update(data).digest());
  return data + '.' + sig;
}

/** Tokenni tekshiradi; to'g'ri va muddati o'tmagan bo'lsa payload, aks holda null. */
export function verifyToken(token, secret) {
  if (!token || !secret) return null;
  const [data, sig] = String(token).split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(data).digest();
  let given;
  try { given = unb64u(sig); } catch { return null; }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  let body;
  try { body = JSON.parse(unb64u(data).toString('utf8')); } catch { return null; }
  if (!body.exp || body.exp < Math.floor(Date.now() / 1000)) return null;
  return body;
}

/** Email'ni soddalashtirib tekshiradi va normallashtiradi. */
export function normalizeEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

/** Tasodifiy, taxmin qilib bo'lmaydigan token (parolni tiklash havolasi uchun). */
export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

/** Matnni SHA-256 (hex) qiladi — tokenlarni bazada ochiq saqlamaslik uchun. */
export function sha256(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}
