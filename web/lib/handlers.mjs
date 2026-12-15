/**
 * API mantig'i — toza funksiyalar: {db, body, token, secret} → {status, json}.
 * Lokal test serveri ham, Vercel funksiyalari ham shu funksiyalarni chaqiradi.
 */
import crypto from 'node:crypto';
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

/* ====================== Shaxsiy Telegram bot (webhook) ==================== */
/*
 * Har bir foydalanuvchi @BotFather dan olgan O'Z botini ulaydi. Token serverda
 * saqlanadi va Telegram webhook ro'yxatdan o'tkaziladi — shunda bot hech qanday
 * Mac/ko'prik ishlamasa ham ishlaydi. Bu mavjud ko'prik oqimiga qo'shimcha.
 */

// Telegram tokeni formati: <bot_id>:<auth_token>
const BOT_TOKEN_RE = /^\d+:[\w-]{30,}$/;

/** core.js day() kabi — serverning lokal vaqtida YYYY-MM-DD. */
function tgDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/**
 * Berilgan vaqt mintaqasidagi bugungi sana (YYYY-MM-DD).
 * Server UTC'da ishlaydi; foydalanuvchilar Asia/Tashkent'da, shu sabab
 * "bugun" to'g'ri kun bo'lishi uchun mintaqa bo'yicha hisoblaymiz.
 */
function todayIn(tz = 'Asia/Tashkent') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const g = (t) => parts.find((p) => p.type === t).value;
    return `${g('year')}-${g('month')}-${g('day')}`;
  } catch { return tgDay(); }
}
function tgParse(s) { return new Date(s + 'T12:00:00'); }
function tgAdd(s, n) { const d = tgParse(s); d.setDate(d.getDate() + n); return tgDay(d); }

/** core.js blank() bilan mos bo'sh ma'lumot (onboarded=true). */
function blankData() {
  return {
    schemaVersion: 1,
    settings: { name: 'Abdulloh', waterGoal: 8, sleepGoal: 8, focusMinutes: 25, currency: 'UZS', onboarded: true },
    daily: {},
    focus: { running: false, remaining: 1500, endAt: null, duration: 25, label: '' },
    tasks: [], projects: [], goals: [], habits: [], workouts: [], meals: [],
    books: [], transactions: [], journal: [], notes: [], contacts: [], focusSessions: []
  };
}

/** core.js occurs() ning soddalashtirilgan ko'rinishi — vazifa shu kuni bormi. */
function occursOn(t, d) {
  if (!t.date) return false;
  if (!t.repeat || t.repeat === 'none') return t.date === d;
  if (d < t.date || (t.until && d > t.until)) return false;
  const w = tgParse(d).getDay();
  if (t.repeat === 'daily') return true;
  if (t.repeat === 'weekdays') return w > 0 && w < 6;
  return t.repeat === 'weekly' && w === tgParse(t.date).getDay();
}
/** core.js completed() — vazifa shu kuni bajarilganmi. */
function doneOn(t, d) {
  return (t.repeat && t.repeat !== 'none') ? (t.doneDates || []).includes(d) : !!t.done;
}
/** Vazifani shu kuni bajarildi deb belgilaydi (takror bo'lsa doneDates ga). */
function markDone(t, d) {
  if (t.repeat && t.repeat !== 'none') {
    t.doneDates = Array.isArray(t.doneDates) ? t.doneDates : [];
    if (!t.doneDates.includes(d)) t.doneDates.push(d);
  } else {
    t.done = true;
  }
}
function habitScheduledOn(h, d) {
  if (h.start && d < h.start) return false;
  if (Array.isArray(h.weekdays) && h.weekdays.length) return h.weekdays.includes(tgParse(d).getDay());
  return true;
}
function habitDoneOn(h, d) {
  return (h.logs?.[d] || 0) >= Math.max(1, +h.target || 1);
}

const TG_HELP = [
  'Buyruqlar:',
  '• bugun — bugungi vazifalar',
  '• + <matn> — yangi vazifa qo‘shish',
  '• bajar <raqam> — vazifani bajarildi deb belgilash',
  '• hafta — haftalik qisqa hisobot',
  '• /yordam — shu ro‘yxatni ko‘rsatish'
].join('\n');

/** Dastur: foydalanuvchining shaxsiy botini ulaydi (token + webhook). */
export async function telegramConnectBot({ db, token, secret, body, tg, origin }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };

  const botToken = String(body?.botToken || '').trim();
  if (!BOT_TOKEN_RE.test(botToken))
    return { status: 400, json: { error: 'Bot token noto‘g‘ri ko‘rinishda.', field: 'botToken' } };

  const info = await tg.getMe(botToken);
  if (!info || !info.ok)
    return { status: 400, json: { error: 'Token ishlamadi. @BotFather dan to‘g‘ri token oling.', field: 'botToken' } };

  // Webhook secret_token: faqat A-Za-z0-9_- (Telegram talabi), 1..256 belgi.
  const botSecret = crypto.randomUUID().replace(/-/g, '');
  const webhookUrl = `${origin}/api/telegram/webhook`;
  const sw = await tg.setWebhook(botToken, webhookUrl, botSecret);
  if (!sw || !sw.ok)
    return { status: 502, json: { error: 'Webhook o‘rnatilmadi: ' + ((sw && sw.description) || '') } };

  await db.saveBot({ userId: user.id, botToken, botUsername: info.username, secret: botSecret });
  return { status: 200, json: { ok: true, username: info.username, name: info.name || '' } };
}

/** Dastur: shaxsiy bot holati. */
export async function telegramBotStatus({ db, token, secret }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  const b = await db.getBotByUser(user.id);
  return { status: 200, json: { connected: !!b, username: b ? b.bot_username : null, active: b ? !!b.chat_id : false } };
}

/** Dastur: shaxsiy botni uzadi (webhook o'chiriladi, token o'chiriladi). */
export async function telegramDisconnectBot({ db, token, secret, tg }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  const b = await db.getBotByUser(user.id);
  if (b) {
    try { await tg.deleteWebhook(b.bot_token); } catch {}
    await db.deleteBotByUser(user.id);
  }
  return { status: 200, json: { ok: true } };
}

/**
 * Telegram webhook — bot xabarini qabul qiladi. Token orqali EMAS,
 * x-telegram-bot-api-secret-token (headerSecret) orqali botni aniqlaydi.
 * Har doim 200 qaytaradi (Telegram qayta yubormasligi uchun).
 */
export async function telegramBotWebhook({ db, body, headerSecret, tg }) {
  try {
    const bot = await db.getBotBySecret(String(headerSecret || ''));
    if (!bot) return { status: 200, json: { ok: true } }; // noma'lum — jimgina e'tiborsiz

    const msg = body && body.message;
    if (!msg || !msg.chat) return { status: 200, json: { ok: true } };

    const chatId = msg.chat.id;
    const text = String(msg.text || '').trim();

    // Birinchi murojaatda chatni bot egasiga bog'laymiz.
    if (!bot.chat_id) await db.setBotChat(bot.user_id, String(chatId));

    // Faqat egasining chati xizmat qiladi (shaxsiy bot).
    const boundChat = bot.chat_id || String(chatId);
    if (String(chatId) !== String(boundChat)) {
      await tg.sendMessage(bot.bot_token, chatId, 'Bu shaxsiy bot. Faqat egasi foydalana oladi.');
      return { status: 200, json: { ok: true } };
    }

    // Foydalanuvchi ma'lumotini yuklash (core.js sxemasi).
    const row = await db.getData(bot.user_id);
    let data; try { data = row ? JSON.parse(row.data) : blankData(); } catch { data = blankData(); }
    if (!data || typeof data !== 'object') data = blankData();
    if (!Array.isArray(data.tasks)) data.tasks = [];
    if (!Array.isArray(data.habits)) data.habits = [];

    const today = todayIn('Asia/Tashkent');
    const lower = text.toLowerCase();
    const firstWord = lower.split(/\s+/)[0] || '';
    let reply;
    let changed = false;

    if (text.startsWith('+') || firstWord === '/qosh' || firstWord === 'qosh') {
      const rest = text.startsWith('+')
        ? text.slice(1).trim()
        : text.slice(firstWord.length).trim();
      if (!rest) {
        reply = 'Vazifa matnini yozing. Masalan: + Sut olish';
      } else {
        const title = rest.slice(0, 500);
        data.tasks.push({ id: crypto.randomUUID(), title, date: today, done: false, category: 'personal' });
        changed = true;
        reply = 'Qo‘shildi: ' + title;
      }
    } else if (['/start', 'start', 'salom'].includes(firstWord)) {
      reply = 'Salom! Men sizning shaxsiy Life Planner botingizman.\n\n' + TG_HELP;
    } else if (['/yordam', 'yordam', 'help'].includes(firstWord)) {
      reply = TG_HELP;
    } else if (firstWord === 'bugun') {
      const list = data.tasks.filter(t => occursOn(t, today));
      const habitsToday = data.habits.filter(h => habitScheduledOn(h, today));
      const habitsDone = habitsToday.filter(h => habitDoneOn(h, today)).length;
      if (!list.length) {
        reply = 'Bugun uchun vazifa yo‘q. "+ <matn>" bilan qo‘shing.';
      } else {
        const lines = list.map((t, i) => `${i + 1}. ${doneOn(t, today) ? '✅' : '⬜'} ${t.title}`);
        reply = `Bugun (${today}):\n` + lines.join('\n');
      }
      reply += `\n\nOdatlar: ${habitsDone}/${habitsToday.length}`;
    } else if (firstWord === 'bajar') {
      const n = parseInt(lower.split(/\s+/)[1], 10);
      const open = data.tasks.filter(t => occursOn(t, today) && !doneOn(t, today));
      if (!Number.isInteger(n) || n < 1 || n > open.length) {
        reply = 'Qaysi vazifa? Masalan: bajar 1. Ro‘yxat uchun "bugun" deb yozing.';
      } else {
        const t = open[n - 1];
        markDone(t, today);
        changed = true;
        reply = 'Bajarildi: ' + t.title;
      }
    } else if (firstWord === 'hafta') {
      let total = 0, done = 0;
      for (let i = 0; i < 7; i++) {
        const d = tgAdd(today, -i);
        for (const t of data.tasks) {
          if (occursOn(t, d)) { total++; if (doneOn(t, d)) done++; }
        }
      }
      reply = `Shu hafta (7 kun): ${done}/${total} vazifa bajarildi.\nOdatlar: ${data.habits.length} ta.`;
    } else {
      reply = 'Tushunmadim. /yordam deb yozing.';
    }

    if (changed) await db.saveData(bot.user_id, JSON.stringify(data));
    if (reply) await tg.sendMessage(bot.bot_token, chatId, reply);
    return { status: 200, json: { ok: true } };
  } catch {
    return { status: 200, json: { ok: true } };
  }
}
