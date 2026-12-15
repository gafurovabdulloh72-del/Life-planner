/**
 * API mantig'i — toza funksiyalar: {db, body, token, secret} → {status, json}.
 * Lokal test serveri ham, Vercel funksiyalari ham shu funksiyalarni chaqiradi.
 */
import { hashPassword, verifyPassword, signToken, verifyToken, normalizeEmail } from './auth.mjs';

const MIN_PASSWORD = 8;
const pub = (u) => ({ id: u.id, email: u.email, name: u.name || '', createdAt: u.created_at || u.createdAt });

/** Ro'yxatdan o'tish: email + parol + ism. */
export async function register({ db, body, secret }) {
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || '');
  const name = String(body?.name || '').trim().slice(0, 80);
  if (!email) return { status: 400, json: { error: 'Email noto‘g‘ri.' } };
  if (password.length < MIN_PASSWORD) return { status: 400, json: { error: `Parol kamida ${MIN_PASSWORD} belgidan iborat bo‘lsin.` } };

  if (await db.getUserByEmail(email)) return { status: 409, json: { error: 'Bu email allaqachon ro‘yxatdan o‘tgan.' } };

  const user = await db.createUser({ email, name, passwordHash: hashPassword(password) });
  const token = signToken({ uid: user.id }, secret);
  return { status: 201, json: { token, user: pub(user) } };
}

/** Kirish: email + parol. */
export async function login({ db, body, secret }) {
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || '');
  if (!email || !password) return { status: 400, json: { error: 'Email va parol kerak.' } };

  const user = await db.getUserByEmail(email);
  // Vaqtni teng saqlash uchun foydalanuvchi topilmasa ham tekshiramiz.
  const ok = user ? verifyPassword(password, user.password_hash) : verifyPassword(password, 'scrypt$1$00$00');
  if (!user || !ok) return { status: 401, json: { error: 'Email yoki parol noto‘g‘ri.' } };

  const token = signToken({ uid: user.id }, secret);
  return { status: 200, json: { token, user: pub(user) } };
}

/** Token orqali foydalanuvchini aniqlaydi. */
async function authUser({ db, token, secret }) {
  const payload = verifyToken(token, secret);
  if (!payload) return null;
  return db.getUserById(payload.uid);
}

/** Joriy foydalanuvchi ma'lumoti. */
export async function me({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  return { status: 200, json: { user: pub(user) } };
}

/** Foydalanuvchi ma'lumotini serverga saqlash (sinxronlash). */
export async function putData({ db, body, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  if (body?.data == null) return { status: 400, json: { error: 'Ma‘lumot yo‘q.' } };
  const json = typeof body.data === 'string' ? body.data : JSON.stringify(body.data);
  if (json.length > 8 * 1024 * 1024) return { status: 413, json: { error: 'Ma‘lumot juda katta.' } };
  const r = await db.saveData(user.id, json);
  return { status: 200, json: { ok: true, updatedAt: r.updatedAt } };
}

/** Serverdagi ma'lumotni olish. */
export async function getData({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  const row = await db.getData(user.id);
  if (!row) return { status: 200, json: { data: null, updatedAt: null } };
  let data; try { data = JSON.parse(row.data); } catch { data = null; }
  return { status: 200, json: { data, updatedAt: row.updatedAt } };
}

/** Admin: barcha foydalanuvchilar ro'yxati (kuzatish uchun). */
export async function adminUsers({ db, token, secret, adminEmail }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  if (!adminEmail || user.email !== normalizeEmail(adminEmail)) {
    return { status: 403, json: { error: 'Ruxsat yo‘q.' } };
  }
  const rows = await db.listUsers();
  return { status: 200, json: { users: rows.map(r => ({
    id: r.id, email: r.email, name: r.name || '',
    createdAt: r.created_at, dataUpdatedAt: r.data_updated_at || null
  })) } };
}
