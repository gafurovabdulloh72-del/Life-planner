/**
 * API mantig'i — toza funksiyalar: {db, body, token, secret} → {status, json}.
 * Lokal test serveri ham, Vercel funksiyalari ham shu funksiyalarni chaqiradi.
 */
import { hashPassword, verifyPassword, signToken, verifyToken, normalizeEmail } from './auth.mjs';

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;   // scrypt'ni haddan tashqari uzun parol bilan yuklamaslik uchun
const MAX_NAME = 80;

const pub = (u) => ({ id: u.id, email: u.email, name: u.name || '', createdAt: u.created_at || u.createdAt });

/** Sessiya tokeni: foydalanuvchi id + token versiyasi (eski sessiyalarni bekor qilish uchun). */
function issueToken(user, secret) {
  return signToken({ uid: user.id, tv: user.token_version || 0 }, secret);
}

/** Ro'yxatdan o'tish: email + parol (+ ixtiyoriy ism). */
export async function register({ db, body, secret }) {
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || '');
  const name = String(body?.name || '').trim().slice(0, MAX_NAME);

  if (!body?.email) return { status: 400, json: { error: 'Email kiriting.', field: 'email' } };
  if (!email) return { status: 400, json: { error: 'Email manzili noto‘g‘ri ko‘rinishda.', field: 'email' } };
  if (!password) return { status: 400, json: { error: 'Parol kiriting.', field: 'password' } };
  if (password.length < MIN_PASSWORD)
    return { status: 400, json: { error: `Parol kamida ${MIN_PASSWORD} ta belgidan iborat bo‘lsin.`, field: 'password' } };
  if (password.length > MAX_PASSWORD)
    return { status: 400, json: { error: 'Parol juda uzun.', field: 'password' } };

  if (await db.getUserByEmail(email))
    return { status: 409, json: { error: 'Bu email allaqachon ro‘yxatdan o‘tgan. Tizimga kiring.', field: 'email' } };

  const user = await db.createUser({ email, name, passwordHash: hashPassword(password) });
  return { status: 201, json: { token: issueToken(user, secret), user: pub(user) } };
}

/** Kirish: email + parol. */
export async function login({ db, body, secret }) {
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || '');
  if (!email || !password) return { status: 400, json: { error: 'Email va parolni kiriting.' } };

  const user = await db.getUserByEmail(email);
  // Vaqtni teng saqlash uchun foydalanuvchi topilmasa ham tekshiramiz (foydalanuvchi borligini oshkor qilmaslik).
  const ok = user ? verifyPassword(password, user.password_hash) : verifyPassword(password, 'scrypt$1$00$00');
  if (!user || !ok) return { status: 401, json: { error: 'Email yoki parol noto‘g‘ri.' } };

  return { status: 200, json: { token: issueToken(user, secret), user: pub(user) } };
}

/** Token orqali foydalanuvchini aniqlaydi; token versiyasini ham tekshiradi. */
async function authUser({ db, token, secret }) {
  const payload = verifyToken(token, secret);
  if (!payload) return null;
  const user = await db.getUserById(payload.uid);
  if (!user) return null;
  // Parol o'zgargan yoki "hamma joydan chiqish" bo'lgan bo'lsa — eski token kuchdan qoladi.
  if ((payload.tv || 0) !== (user.token_version || 0)) return null;
  return user;
}

/** Joriy foydalanuvchi ma'lumoti. */
export async function me({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  return { status: 200, json: { user: pub(user) } };
}

/** Barcha qurilmalardan chiqish — joriy tokendan boshqa hammasi bekor bo'ladi. */
export async function logoutAll({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  await db.bumpTokenVersion(user.id);
  const fresh = await db.getUserById(user.id);
  return { status: 200, json: { ok: true, token: issueToken(fresh, secret) } };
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

/* ============================ Telegramni ulash ============================ */

/** Dasturda: akkauntga Telegramni ulash uchun bir martalik kod yaratish. */
export async function telegramLinkCode({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  const { code, expiresAt } = await db.createLinkCode(user.id);
  return { status: 200, json: { code, expiresAt } };
}

/** Dasturda: Telegram ulanganmi (qaysi chatlar). */
export async function telegramStatus({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  const chats = await db.listChatsByUser(user.id);
  return { status: 200, json: { linked: chats.length > 0, chats } };
}

/** Dasturda: Telegramni akkauntdan uzish. */
export async function telegramUnlink({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  await db.unlinkUser(user.id);
  return { status: 200, json: { ok: true } };
}

/* ---- Quyidagilar ko'prik (bot) tomonidan BRIDGE_SECRET bilan chaqiriladi ---- */

/** Ko'prik: foydalanuvchi bergan kodni chatga bog'laydi. */
export async function telegramConfirm({ db, body }) {
  const code = String(body?.code || '').trim();
  const chatId = body?.chatId;
  if (!code || chatId == null) return { status: 400, json: { error: 'code va chatId kerak.' } };
  const userId = await db.consumeLinkCode(code);
  if (!userId) return { status: 400, json: { error: 'Kod noto‘g‘ri yoki muddati o‘tgan.' } };
  await db.linkChat(chatId, userId);
  const user = await db.getUserById(userId);
  return { status: 200, json: { ok: true, user: user ? pub(user) : null } };
}

/** Ko'prik: chatga bog'langan akkauntning ma'lumotini oladi. */
export async function bridgeGetData({ db, body }) {
  const userId = await db.getUserIdByChat(body?.chatId);
  if (!userId) return { status: 404, json: { error: 'Bu chat hali akkauntga ulanmagan.' } };
  const row = await db.getData(userId);
  if (!row) return { status: 200, json: { userId, data: null, updatedAt: null } };
  let data; try { data = JSON.parse(row.data); } catch { data = null; }
  return { status: 200, json: { userId, data, updatedAt: row.updatedAt } };
}

/** Ko'prik: chatga bog'langan akkauntga ma'lumotni saqlaydi. */
export async function bridgePutData({ db, body }) {
  const userId = await db.getUserIdByChat(body?.chatId);
  if (!userId) return { status: 404, json: { error: 'Bu chat hali akkauntga ulanmagan.' } };
  if (body?.data == null) return { status: 400, json: { error: 'Ma‘lumot yo‘q.' } };
  const json = typeof body.data === 'string' ? body.data : JSON.stringify(body.data);
  if (json.length > 8 * 1024 * 1024) return { status: 413, json: { error: 'Ma‘lumot juda katta.' } };
  const r = await db.saveData(userId, json);
  return { status: 200, json: { ok: true, userId, updatedAt: r.updatedAt } };
}

/* ================================ Admin ================================= */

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
