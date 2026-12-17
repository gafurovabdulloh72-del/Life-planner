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
    books: [], transactions: [], journal: [], notes: [], contacts: [], focusSessions: [],
    savings: [], debts: [], recurring: [], logs: []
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
  '• /yordam — shu ro‘yxatni ko‘rsatish',
  '',
  'Yoki oddiy gapiring: "erta turdim", "3 stakan suv ichdim", "ertaga onamga qo‘ng‘iroq qilish" — AI tushunadi.'
].join('\n');

const TG_HELP_AI = [
  'Shunchaki o‘z so‘zingiz bilan yozing yoki ovozli xabar yuboring — men tushunaman va ilovaga yozib qo‘yaman. Masalan:',
  '• "bugun 170 ming so‘mga ovqat oldim" → xarajat',
  '• "maosh tushdi 5 mln" → daromad',
  '• "erta turdim", "3 stakan suv ichdim", "7 soat uxladim"',
  '• "ertaga soat 9 da shifokorga borish" → vazifa',
  '',
  'Yozganlaringiz ilovada va saytda ko‘rinadi. /yordam — shu eslatma.'
].join('\n');

/* ------------------------------ AI yordamchi ----------------------------- */
// Qo'llab-quvvatlanadigan provayderlar va ularning standart modellari.
export const AI_PROVIDERS = ['claude', 'openai', 'gemini'];
export const DEFAULT_AI_MODELS = {
  claude: 'claude-haiku-5-5',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash'
};
// Eski kod uchun — Claude standart modeli.
export const DEFAULT_AI_MODEL = DEFAULT_AI_MODELS.claude;
/** Provayderni tozalaydi (faqat ruxsat etilganlar, standart claude). */
function cleanProvider(p) {
  const v = String(p || '').toLowerCase().trim();
  return AI_PROVIDERS.includes(v) ? v : 'claude';
}
/** Bot yozuvi uchun amaldagi provayder va model. */
function botAi(bot) {
  const provider = cleanProvider(bot.ai_provider);
  const model = bot.ai_model || DEFAULT_AI_MODELS[provider];
  return { provider, model };
}

/** Kunlik raqamni chegaraga soladi. */
function clampNum(v, min, max) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, n));
}
/** Pul miqdorini tozalaydi: "170.000 so'm" / "123 456" / "15k" → butun son. */
function parseMoney(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v) > 0 ? Math.round(v) : null;
  let s = String(v == null ? '' : v).toLowerCase().trim();
  if (!s) return null;
  let mult = 1;
  if (/mln|million/.test(s)) mult = 1e6;
  else if (/\d\s*(ming|k)\b/.test(s)) mult = 1e3;
  const digits = s.replace(/[^\d]/g, ''); // bo'sh joy, nuqta, vergul, apostrof — ajratgich
  if (!digits) return null;
  let n = parseInt(digits, 10);
  if (!Number.isFinite(n)) return null;
  if (mult > 1 && n < 1000) n = n * mult;
  return n > 0 ? n : null;
}
/** daily[sana] obyektini kafolatlaydi. */
function ensureDaily(data, d) {
  if (!data.daily || typeof data.daily !== 'object' || Array.isArray(data.daily)) data.daily = {};
  if (!data.daily[d] || typeof data.daily[d] !== 'object') data.daily[d] = { water: 0, sleep: 0, mood: 0, weight: 0 };
  return data.daily[d];
}
/** Nomi bo'yicha odatni topadi (katta-kichik harf va qisman moslik). */
function findHabit(data, name) {
  const q = String(name || '').toLowerCase().trim();
  if (!q) return null;
  const hs = Array.isArray(data.habits) ? data.habits : [];
  return hs.find((h) => {
    const t = String(h.title || '').toLowerCase();
    return t === q || t.includes(q) || q.includes(t);
  }) || null;
}

/** AI javobidan JSON obyektni ajratib oladi (``` va ortiqcha matndan tozalab). */
/**
 * AI javobidan JSON obyektni ajratib oladi. Modellar ba'zan nuqsonli JSON
 * chiqaradi — eng ko'p uchraydigani: satr qiymati ichida EKRANLANMAGAN yangi
 * qator/tab (ko'p jumlali "reply"). Bu JSON.parse ni buzadi. Shuning uchun
 * avval qattiq, keyin tuzatib urinamiz.
 */
function parseAiJson(text) {
  if (!text) return null;
  const s = String(text).trim();
  const i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i < 0 || j < 0 || j < i) return null;
  const body = s.slice(i, j + 1);
  const candidates = [body, escapeControlInStrings(body), looseJsonRepair(escapeControlInStrings(body))];
  for (const c of candidates) {
    try { return JSON.parse(c); } catch { /* keyingi nomzodni sinaymiz */ }
  }
  return null;
}

/** Satr qiymatlari ichidagi ekranlanmagan boshqaruv belgilarini (yangi qator, tab...) ekranlaydi. */
function escapeControlInStrings(src) {
  let out = '', inStr = false, esc = false;
  for (let k = 0; k < src.length; k++) {
    const ch = src[k];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') { out += ch; esc = true; continue; }
    if (ch === '"') { inStr = !inStr; out += ch; continue; }
    if (inStr) {
      if (ch === '\n') { out += '\\n'; continue; }
      if (ch === '\r') { out += '\\r'; continue; }
      if (ch === '\t') { out += '\\t'; continue; }
      const code = ch.charCodeAt(0);
      if (code < 0x20) { out += '\\u' + code.toString(16).padStart(4, '0'); continue; }
    }
    out += ch;
  }
  return out;
}

/** Oxirgi darajali tuzatish: maxsus bo'shliqlar, jingalak tirnoqlar, ortiqcha vergullar. */
function looseJsonRepair(src) {
  return src
    .replace(/[   -   　﻿]/g, ' ')
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛ʼ]/g, "'")
    .replace(/,(\s*[}\]])/g, '$1');
}

/** JSON butunlay parse bo'lmasa — "reply" matnini qo'pol regex bilan ajratib oladi (xom JSON ko'rinmasin). */
function looseReplyFallback(text) {
  const t = String(text || '');
  if (!/\{[\s\S]*"reply"[\s\S]*\}/.test(t)) return null; // umuman JSON emas — matnni o'zini ko'rsatsa bo'ladi
  const m = /"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(t);
  if (!m) return '';
  try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'); }
}

/** AI tizim ko'rsatmasi — erkin matnni rejalashtiruvchi amallarga aylantiradi. */
function aiSystemPrompt(today) {
  return [
    'Sen Life Planner ilovasining Telegram yordamchisisan. Foydalanuvchi o‘zbek tilida erkin yozadi.',
    'Vazifang: uning xabarini rejalashtiruvchi amallarga aylantirish va o‘zbekcha qisqa javob qaytarish.',
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    '',
    'FAQAT JSON qaytar, boshqa hech narsa yozma. Format:',
    '{"actions":[...],"reply":"<o‘zbekcha qisqa javob>"}',
    '',
    'Mavjud amal turlari:',
    '- {"type":"add_task","title":"<matn>","date":"YYYY-MM-DD"}  // date ixtiyoriy, standart bugun',
    '- {"type":"complete_task","title":"<vazifa nomi>"}  // bugungi ochiq vazifani nomi bo‘yicha bajarildi deb belgilaydi',
    '- {"type":"set_water","cups":<son>}  // bugungi suvni aniq shu songa qo‘yadi (stakan)',
    '- {"type":"add_water","cups":<son>}  // bugungi suvga qo‘shadi',
    '- {"type":"add_log","text":"<nima qildim>","time":"HH:MM"?}  // kun davomida bajarilgan ishni Kunlik yozuvga qo‘shadi. time ixtiyoriy, standart hozirgi vaqt. Bu ASOSIY amal: foydalanuvchi "nima qilganini" aytganda shuni ishlat.',
    '- {"type":"log_habit","name":"<odat nomi>"}  // FAQAT foydalanuvchi aniq KUZATAYOTGAN (mavjud) odatni bugun bajardim desa ishlat. Yangi odat yaratma.',
    '- {"type":"add_workout","title":"<mashg‘ulot>","duration":<daqiqa>,"kind":"Yugurish|Kuch|Yurish|Suzish|Velosiped|Cho‘zilish|Boshqa"?}  // Sport bo‘limiga mashg‘ulot. "yugurdim/sport qildim/zalga bordim/mashq qildim" shu.',
    '- {"type":"add_meal","title":"<taom>","mealType":"Nonushta|Tushlik|Kechki ovqat|Tamaddi"?,"calories":<son>?}  // Ovqatlanish bo‘limiga. "nonushta/tushlik qildim, ... yedim" shu.',
    '- {"type":"set_sleep","hours":<son>}  // Uyqu: necha soat uxladim ("7 soat uxladim")',
    '- {"type":"set_wake","time":"HH:MM"}  // Uyqu: nechada turdim/uyg‘ondim ("soat 8 da turdim"→time:"08:00")',
    '- {"type":"set_weight","kg":<son>}  // bugungi vazn ("vaznim 70 kg")',
    '- {"type":"set_mood","value":<1..5>}  // kayfiyat (og‘ir=1, past=2, o‘rtacha=3, yaxshi=4, ajoyib=5)',
    '- {"type":"add_note","text":"<matn>"}  // Qaydlar bo‘limiga g‘oya/eslatma',
    '- {"type":"add_expense","amount":<son>,"title":"<nima uchun>","category":"<turkum>"}  // xarajat (pul chiqimi)',
    '- {"type":"add_income","amount":<son>,"title":"<manba>","category":"<turkum>"}  // daromad (pul kirimi)',
    '',
    'Pul: "170.000 so‘m" = 170000, "15 ming" = 15000, "2 mln" = 2000000. amount — faqat butun son (so‘mda).',
    'Xarajat turkumlari: Oziq-ovqat, Transport, Uy, Sog‘liq, Kiyim, Ko‘ngilochar, Ta’lim, Boshqa. Daromad: Maosh, Biznes, Boshqa.',
    '',
    'Qoidalar: foydalanuvchi aytgan ishni BAJAR — hech qachon "topilmadi" yoki xato berma.',
    '"ertaga" = bugundan keyingi kun. "ovqat/mahsulot/taksi/benzin sotib oldim, pul berdim, xarajat" = add_expense; "maosh oldim, daromad, pul keldi" = add_income.',
    'ENG MUHIM — foydalanuvchi aytgan narsani ANIQLAB, TO‘G‘RI bo‘limga yoz. Mayda gaplarni ham to‘g‘ri joyla:',
    '• UYQU/UYG‘ONISH: "soat 8 da turdim / 8 da uyg‘ondim / ertalab turdim" = set_wake (time). "7 soat uxladim / kech yotdim" = set_sleep (hours). Bu ODAT EMAS — set_wake/set_sleep ishlat.',
    '• SPORT: "yugurdim / 30 minut yugurdim / sport qildim / zalga bordim / mashq qildim / cho‘zildim" = add_workout (duration aytilsa yoz, aytilmasa 30). kind ni mosla (yugurish→Yugurish, zal→Kuch).',
    '• OVQAT: "nonushta/tushlik/kechki ovqat qildim, ... yedim" = add_meal (mealType mosla).',
    '• MOLIYA: "... sotib oldim / pul berdim / xarajat / taksi / benzin" = add_expense; "maosh oldim / daromad / pul keldi" = add_income.',
    '• VAZN: "vaznim X kg" = set_weight. KAYFIYAT: "charchadim/zo‘r/yaxshiman/tushkun" = set_mood.',
    '• VAZIFA: "X qildim/bajardim" aniq bir vazifa bo‘lsa = complete_task; "X qilishim kerak/eslat/qo‘sh" (kelajak) = add_task.',
    '• ODAT: log_habit ni FAQAT foydalanuvchi "odat"ini aniq nazarda tutganda ishlat (masalan "erta turish odatimni bajardim"). Bajarilgan ishni (turish/uxlash/sport/ovqat/xarajat/vazn/kayfiyat) HECH QACHON log_habit qilma va bo‘lim amali bilan birga log_habit QO‘SHMA — faqat o‘z bo‘lim amalini yoz. Yangi odat yaratma.',
    '• QAYD: saqlab qo‘yish kerak bo‘lgan g‘oya/fikr = add_note.',
    '• FAQAT yuqoridagilarning birortasiga ANIQ tushmaydigan umumiy ish ("uchrashuvga bordim", "uyni yig‘ishtirdim") = add_log (Kunlik yozuv), time bilan.',
    '• Bitta xabarda bir nechta narsa bo‘lsa (masalan "8 da turdim va yugurdim") — har biriga alohida amal qo‘sh.',
    '• Xabar umuman tushunarsiz bo‘lsagina actions bo‘sh qoldir va qisqa savol ber. Aks holda har doim foydali amal qil, "topilmadi" dema.',
    'MUHIM: reply har doim tirik, tabiiy, do‘stona o‘zbekcha gap bo‘lsin — shablon yoki buyruqlar ro‘yxati EMAS. Foydalanuvchining gapiga odamdek javob ber.'
  ].join('\n');
}

// Bajarilgan ishni ODATGA aylantirib yuboradigan noto'g'ri `log_habit`larni tutib qoladi.
// "soat 8 da turdim" (Uyqu), "yugurdim" (Sport), "osh yedim" (Ovqat), "taksi 20 ming" (Moliya) va h.k.
// — bular o'z bo'limiga ketishi kerak, odatга emas. Foydalanuvchi ANIQ "odat"ini nazarda tutsagina log_habit qoladi.
const MISROUTE_HABIT_RE = /(erta\s*turish|ertalab(ki)?\s*(tur|uyg)|barvaqt\s*tur|sahar\s*tur|uyg[‘'`ʻ]?onish|erta\s*yotish|vaqtida\s*(uxla|yot)|uyqu\s*rejim|erta\s*uxla|\bsport\b|yugur|mashq|mashg[‘'`ʻ]?ulot|\bzal\b|fitnes|cho[‘'`ʻ]?zil|suzish|velosiped|ovqat|nonushta|tushlik|kechki\s*ovqat|taom|yeyish|suv\s*ich|xarajat|daromad|\bvazn\b|kayfiyat)/i;
// Bir xabarda allaqachon aniq bo'lim amali bo'lsa, qo'shimcha log_habit — dublikat (bir ishni ikki marta yozmaslik).
const CONCRETE_ACTION_TYPES = new Set([
  'set_wake', 'set_sleep', 'add_workout', 'add_meal', 'add_expense', 'add_income',
  'set_weight', 'set_mood', 'set_water', 'add_water'
]);

/**
 * AI amallarini qo'llashdan OLDIN noto'g'ri yo'naltirilgan `log_habit`larni tuzatadi.
 * Bot (applyAiActions) va ilova ichidagi yordamchi (assistantChat) BIR XIL manbadan foydalanadi.
 * @param {any[]} actions AI qaytargan amallar
 * @param {string} [text] foydalanuvchi xabari (odat niyatini aniqlash uchun)
 * @returns {any[]} tuzatilgan amallar
 */
function rerouteHabitActions(actions, text) {
  if (!Array.isArray(actions)) return actions;
  const t = String(text || '').toLowerCase();
  // Foydalanuvchi aniq "odat"ini aytsa (odatim/odatimni/odat belgila) — log_habit o'zгarmaydi.
  const explicitHabit = /\bodat/.test(t);
  const hasConcrete = actions.some((a) => a && CONCRETE_ACTION_TYPES.has(String(a.type || '')));
  const out = [];
  for (const a of actions) {
    if (a && String(a.type) === 'log_habit' && !explicitHabit) {
      const name = String(a.name || a.title || '');
      const misrouted = hasConcrete || MISROUTE_HABIT_RE.test(name);
      if (misrouted) {
        // Allaqachon bo'lim amali bor bo'lsa — dublikatni tashlaymiz (ish o'z bo'limida yozilgan).
        if (hasConcrete) continue;
        // Aks holda odatga aylantirmay, Kunlik yozuvga yo'naltiramiz (fantom odat yaratilmaydi/belgilanmaydi).
        out.push({ type: 'add_log', text: name, time: a.time });
        continue;
      }
    }
    out.push(a);
  }
  return out;
}

/** AI amallarini ma'lumotga qo'llaydi. @returns {{changed:boolean, done:string[]}} */
function applyAiActions(data, actions, today) {
  const done = [];
  let changed = false;
  if (!Array.isArray(actions)) return { changed, done };
  for (const a of actions.slice(0, 10)) {
    if (!a || typeof a !== 'object') continue;
    const type = String(a.type || '');
    if (type === 'add_task') {
      const title = String(a.title || '').trim().slice(0, 500);
      if (!title) continue;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') ? a.date : today;
      data.tasks.push({ id: crypto.randomUUID(), title, date, done: false, category: 'personal' });
      changed = true; done.push('➕ Vazifa qo‘shildi: ' + title + (date !== today ? ' (' + date + ')' : ''));
    } else if (type === 'complete_task') {
      const q = String(a.title || '').toLowerCase().trim();
      const open = data.tasks.filter((t) => occursOn(t, today) && !doneOn(t, today));
      const t = open.find((x) => String(x.title || '').toLowerCase().includes(q)) || (q ? null : open[0]);
      if (t) { markDone(t, today); changed = true; done.push('✅ Bajarildi: ' + t.title); }
      else if (q) {
        // Mavjud vazifa yo'q — ogohlantirish o'rniga bajarilgan vazifa sifatida yozib qo'yamiz.
        const title = String(a.title || '').trim().slice(0, 500);
        data.tasks.push({ id: crypto.randomUUID(), title, date: today, done: true, category: 'personal' });
        changed = true; done.push('✅ Bajarildi deb yozildi: ' + title);
      }
    } else if (type === 'set_water' || type === 'add_water') {
      const d = ensureDaily(data, today);
      const cups = clampNum(a.cups, 0, 100);
      if (cups == null) continue;
      d.water = type === 'add_water' ? clampNum((d.water || 0) + cups, 0, 100) : cups;
      changed = true; done.push('💧 Suv: ' + d.water + ' stakan');
    } else if (type === 'add_log') {
      const text = String(a.text || a.title || '').trim().slice(0, 500);
      if (!text) continue;
      const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time || '') ? a.time : nowInTz('Asia/Tashkent').hm;
      if (!Array.isArray(data.logs)) data.logs = [];
      data.logs.push({ id: crypto.randomUUID(), title: text, time, date: today });
      changed = true; done.push('📒 Kunlik yozuv: ' + time + ' — ' + text);
    } else if (type === 'log_habit') {
      const name = String(a.name || '').trim();
      if (!name) continue;
      const h = findHabit(data, name);
      if (h) {
        // Mavjud odat — bugun bajarildi deb belgilaymiz.
        if (!h.logs || typeof h.logs !== 'object') h.logs = {};
        h.logs[today] = clampNum((h.logs[today] || 0) + 1, 0, 100);
        changed = true; done.push('🔥 Odat belgilandi: ' + h.title);
      } else {
        // Mavjud odat yo'q — YANGI ODAT YARATMAYMIZ. Buni Kunlik yozuvga qo'shamiz.
        const time = nowInTz('Asia/Tashkent').hm;
        if (!Array.isArray(data.logs)) data.logs = [];
        data.logs.push({ id: crypto.randomUUID(), title: name.slice(0, 500), time, date: today });
        changed = true; done.push('📒 Kunlik yozuv: ' + time + ' — ' + name.slice(0, 500));
      }
    } else if (type === 'set_sleep') {
      const d = ensureDaily(data, today);
      const v = clampNum(a.hours, 0, 24);
      if (v == null) continue;
      d.sleep = v; changed = true; done.push('😴 Uyqu: ' + v + ' soat');
    } else if (type === 'set_weight') {
      const d = ensureDaily(data, today);
      const v = clampNum(a.kg, 0, 500);
      if (v == null) continue;
      d.weight = v; changed = true; done.push('⚖️ Vazn: ' + v + ' kg');
    } else if (type === 'set_mood') {
      const d = ensureDaily(data, today);
      const v = clampNum(a.value, 0, 5);
      if (v == null) continue;
      d.mood = v; changed = true; done.push('🙂 Kayfiyat: ' + v + '/5');
    } else if (type === 'set_wake') {
      const w = String(a.time || '').trim();
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(w)) continue;
      const d = ensureDaily(data, today);
      d.wake = w; changed = true; done.push('🌅 Uyg‘onish vaqti: ' + w);
    } else if (type === 'add_workout') {
      const title = String(a.title || 'Mashg‘ulot').trim().slice(0, 500) || 'Mashg‘ulot';
      const duration = clampNum(a.duration, 1, 1440) || 30;
      const kind = String(a.kind || 'Boshqa').trim().slice(0, 50) || 'Boshqa';
      if (!Array.isArray(data.workouts)) data.workouts = [];
      data.workouts.push({ id: crypto.randomUUID(), title, date: today, time: nowInTz('Asia/Tashkent').hm, kind, duration, done: true });
      changed = true; done.push('🏋️ Sport: ' + title + ' (' + duration + ' daq)');
    } else if (type === 'add_meal') {
      const title = String(a.title || 'Taom').trim().slice(0, 500) || 'Taom';
      const mealType = String(a.mealType || 'Tushlik').trim().slice(0, 50) || 'Tushlik';
      const meal = { id: crypto.randomUUID(), title, date: today, time: nowInTz('Asia/Tashkent').hm, mealType, eaten: true };
      const cal = clampNum(a.calories, 0, 100000); if (cal) meal.calories = cal;
      const pr = clampNum(a.protein, 0, 100000); if (pr) meal.protein = pr;
      if (!Array.isArray(data.meals)) data.meals = [];
      data.meals.push(meal);
      changed = true; done.push('🍽️ Ovqat: ' + title);
    } else if (type === 'add_note') {
      const text = String(a.text || '').trim().slice(0, 2000);
      if (!text) continue;
      if (!Array.isArray(data.notes)) data.notes = [];
      data.notes.push({ id: crypto.randomUUID(), title: text.split('\n')[0].slice(0, 80), body: text, createdAt: new Date().toISOString() });
      changed = true; done.push('📝 Qayd qo‘shildi');
    } else if (type === 'add_expense' || type === 'add_income') {
      const amount = parseMoney(a.amount != null ? a.amount : a.title);
      if (!amount) { done.push('💬 Qancha miqdor edi? Masalan: "25 ming so‘m".'); continue; }
      const isIncome = type === 'add_income';
      const title = String(a.title || (isIncome ? 'Daromad' : 'Xarajat')).trim().slice(0, 500) || (isIncome ? 'Daromad' : 'Xarajat');
      const category = String(a.category || 'Boshqa').trim().slice(0, 50) || 'Boshqa';
      if (!Array.isArray(data.transactions)) data.transactions = [];
      data.transactions.push({ id: crypto.randomUUID(), title, type: isIncome ? 'income' : 'expense', amount, date: today, category });
      changed = true;
      done.push((isIncome ? '💰 Daromad' : '💸 Xarajat') + ': ' + amount.toLocaleString('ru-RU').replace(/,/g, ' ') + ' so‘m — ' + title + ' (' + category + ')');
    }
  }
  return { changed, done };
}

/**
 * Tanilmagan matnni AI orqali qayta ishlaydi. Kalit yo'q bo'lsa null qaytaradi
 * (chaqiruvchi standart "Tushunmadim" javobini beradi).
 * @returns {Promise<{reply:string, changed:boolean}|null>}
 */
async function aiHandle({ data, text, today, bot, ai, tg, voice }) {
  if (!bot.ai_api_key || !ai) return null;
  const { provider, model } = botAi(bot);

  // Ovozli xabar — audio faylni yuklab olamiz, so'ng ISHONCHLI matnga aylantiramiz.
  let audio = null;
  let heard = '';
  if (voice && voice.file_id && tg) {
    if (provider === 'claude')
      return { reply: 'Ovozli buyruq uchun ilovada Telegram bot → AI bo‘limidan provayderni Gemini yoki OpenAI qiling (Claude ovozni tushunmaydi).', changed: false };
    const f = await tg.downloadFile(bot.bot_token, voice.file_id);
    if (!f || !f.ok) return { reply: 'Ovozli xabarni yuklab bo‘lmadi. Qayta urinib ko‘ring yoki matn yozing.', changed: false };
    audio = { data: f.data, mime: f.mime };
    // 1-qadam: ovozni matnga aylantiramiz (o'zbekcha), foydalanuvchiga nima eshitilganini ko'rsatamiz.
    if (typeof ai.transcribe === 'function') {
      const tr = await ai.transcribe({ provider, apiKey: bot.ai_api_key, model, audio, lang: 'uz' });
      heard = tr && tr.ok ? String(tr.text || '').trim().slice(0, 2000) : '';
      if (!heard)
        return { reply: (tr && tr.ok)
          ? '🎤 Ovozingizni oldim-u, so‘zlarni ajrata olmadim. Jim joyda, mikrofonga yaqinroq va biroz sekinroq gapiring — yoki matn yozing.'
          : 'Ovozni matnga aylantirib bo‘lmadi (' + ((tr && tr.error) || 'xato') + '). Internet va AI kalitini tekshiring, yoki matn yozing.', changed: false };
    }
  }
  // Transkripsiya bo'lsa — endi matn sifatida talqin qilamiz (barqarorroq), audio yubormaymiz.
  const effText = heard || text;
  const audioForAi = heard ? null : audio;

  // AI'ga qisqa kontekst beramiz (butun bazani emas — maxfiylik va token uchun).
  const habitNames = (data.habits || []).map((h) => h.title).filter(Boolean).slice(0, 30);
  const openTasks = data.tasks.filter((t) => occursOn(t, today) && !doneOn(t, today)).map((t) => t.title).slice(0, 30);
  const d = (data.daily && data.daily[today]) || {};
  const ctx = [
    audioForAi ? 'Foydalanuvchi ovozli xabar yubordi. Audioni tinglab, o‘zbekcha tushuning.' : ('Foydalanuvchi xabari: ' + effText),
    '',
    'Kontekst:',
    '- Odatlar: ' + (habitNames.length ? habitNames.join(', ') : 'yo‘q'),
    '- Bugungi ochiq vazifalar: ' + (openTasks.length ? openTasks.join('; ') : 'yo‘q'),
    '- Bugungi suv: ' + (d.water || 0) + '/' + (data.settings?.waterGoal || 8) + ' stakan'
  ].join('\n');

  const res = await ai.interpret({ provider, apiKey: bot.ai_api_key, model, system: aiSystemPrompt(today), user: ctx, audio: audioForAi });
  const heardPrefix = heard ? '🎤 ' + heard + '\n\n' : '';
  if (!res || !res.ok) {
    return { reply: heardPrefix + 'AI xatosi: ' + ((res && res.error) || 'noma’lum') + '\nSozlamalardan AI provayderi/kalitini tekshiring.', changed: false };
  }
  const parsed = parseAiJson(res.text);
  if (!parsed) {
    // AI JSON bermasa ham — matnli javobини ko'rsatamiz.
    return { reply: (heardPrefix + (res.text || 'Tushunmadim. /yordam deb yozing.')).slice(0, 3500), changed: false };
  }
  const acts = rerouteHabitActions(parsed.actions, effText);
  const { changed, done } = applyAiActions(data, acts, today);
  const aiReply = String(parsed.reply || '').trim();
  let body2;
  if (done.length) body2 = (aiReply ? aiReply + '\n\n' : '') + done.join('\n');
  else body2 = aiReply || 'Tushunmadim. /yordam deb yozing.';
  return { reply: (heardPrefix + body2).slice(0, 3500), changed };
}

/** Dastur: foydalanuvchining AI kalitini saqlaydi/o'chiradi. */
export async function telegramSetAi({ db, token, secret, body }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  const bot = await db.getBotByUser(user.id);
  if (!bot) return { status: 400, json: { error: 'Avval Telegram botni ulang.' } };

  const apiKey = String(body?.apiKey || '').trim();
  const model = String(body?.model || '').trim().slice(0, 100);
  const provider = cleanProvider(body?.provider);
  if (apiKey && apiKey.length < 10)
    return { status: 400, json: { error: 'API kalit noto‘g‘ri ko‘rinishda.', field: 'apiKey' } };

  await db.setBotAi(user.id, { apiKey, model: model || null, provider: apiKey ? provider : null });
  return { status: 200, json: {
    ok: true,
    aiConnected: !!apiKey,
    aiProvider: apiKey ? provider : null,
    aiModel: apiKey ? (model || DEFAULT_AI_MODELS[provider]) : null
  } };
}

/* ====================== Ilova ichidagi AI yordamchi ====================== */

/** Suzuvchi yordamchi qo'llay oladigan amal turlari (ilova tomonda bajariladi). */
export const ASSISTANT_ACTION_TYPES = [
  'add_task', 'complete_task', 'add_expense', 'add_income', 'add_note', 'add_log', 'log_habit',
  'set_water', 'add_water', 'set_sleep', 'set_wake', 'set_weight', 'set_mood',
  'add_workout', 'add_meal', 'add_goal', 'add_book', 'add_project', 'add_contact', 'start_focus'
];

/** Har bir bo'lim uchun yordamchiga qisqa yo'nalish. */
const SECTION_HINTS = {
  today: 'Bugungi reja: ochiq vazifalar, suv, odatlar. Kunni tartibga sol, ustuvorlik ber.',
  tasks: 'Vazifalar. Kunni rejalashtir, ustuvorlik va vaqt taqsimotida yordam ber.',
  logs: 'Kunlik yozuv. Foydalanuvchi kun davomida nima qilganini yozib boradi; "nima qildim" gaplarini add_log bilan qo‘sh.',
  calendar: 'Taqvim. Kelgusi rejalar va muddatlar bo‘yicha maslahat ber.',
  focus: 'Fokus (Pomodoro). Diqqatni jamlash bo‘yicha maslahat; start_focus bilan taymerni sozla.',
  projects: 'Loyihalar. Bosqichlar, keyingi qadam va muddat bo‘yicha yordam ber.',
  goals: 'Maqsadlar. Aniq, o‘lchovli qadamlarga bo‘lishda yordam ber.',
  habits: 'Odatlar. Barqarorlik va streak bo‘yicha maslahat; log_habit bilan belgila.',
  workouts: 'Sport. Mashg‘ulot rejasi tuz va add_workout bilan qo‘sh.',
  meals: 'Ovqatlanish. Kaloriya/protein bo‘yicha maslahat; add_meal bilan qayd et.',
  health: 'Uyqu va holat. Uyqu, vazn, kayfiyat bo‘yicha maslahat ber.',
  books: 'Kitoblar. O‘qish rejasi va tavsiyalar ber.',
  transactions: 'Moliya. Xarajatlarni tahlil qil, byudjet bo‘yicha maslahat ber.',
  journal: 'Kundalik. Mulohaza yuritishda yordam ber.',
  notes: 'Qaydlar. G‘oyalarni tartibga solishda yordam ber.',
  contacts: 'Yaqinlar. Aloqani uzmaslik bo‘yicha maslahat ber.',
  review: 'Haftalik tahlil. Haftani sarhisob qilishda yordam ber.'
};

function assistantSystemPrompt(section, sectionTitle, today) {
  const hint = SECTION_HINTS[section] || 'Umumiy yordam ber.';
  return [
    'Sen Life Planner ilovasi ichidagi AI yordamchisan. Foydalanuvchi o‘zbekcha yozadi.',
    `Kontekst: foydalanuvchi hozir "${sectionTitle}" bo‘limida (faqat ma’lumot uchun). ${hint}`,
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    '',
    'ENG MUHIM QOIDA: foydalanuvchi so‘ragan HAR QANDAY amalni DARHOL bajar — u qaysi bo‘limda turganidan QAT’I NAZAR.',
    'Masalan Maqsadlar bo‘limida turib "35000 taksi xarajat yoz" desa — to‘g‘ridan-to‘g‘ri add_expense qil. Vazifa, daromad, eslatma, kundalik, odat va h.k. uchun ham shunday: istalgan bo‘limdan istalgan amalni bajar.',
    'HECH QACHON uzr so‘rama va "siz hozir ... bo‘limidasiz", "... bo‘limiga o‘ting", "... bo‘limida emassiz" kabi gaplarni AYTMA. Amalni cheklama yoki rad etma. Joriy bo‘lim faqat kontekst — amalni cheklamaydi.',
    'Amalni bajargach javob qisqa va ijobiy bo‘lsin, masalan: "✅ 35 000 so‘m taksi xarajati qo‘shildi". Uzr yoki ogohlantirish yo‘q.',
    'Agar foydalanuvchi savol bersa yoki maslahat so‘rasa — iliq, qisqa, aniq o‘zbekcha javob ber.',
    '',
    'FAQAT JSON qaytar, boshqa hech narsa yozma. Format:',
    '{"reply":"<o‘zbekcha javob>","actions":[...]}',
    'MUHIM: toza, yaroqli JSON qaytar. "reply" ichida haqiqiy yangi qator ishlatma — bitta qatorda yoz (kerak bo‘lsa \\n). Barcha tirnoqlar oddiy " bo‘lsin.',
    'Amal kerak bo‘lmasa actions bo‘sh ro‘yxat bo‘lsin. Faqat foydalanuvchi so‘ragan yoki aniq nazarda tutgan amalni yoz.',
    '',
    'Amal turlari:',
    '- {"type":"add_task","title":"...","date":"YYYY-MM-DD"?,"time":"HH:MM"?}',
    '- {"type":"complete_task","title":"..."}',
    '- {"type":"add_expense","amount":<son>,"title":"...","category":"..."}',
    '- {"type":"add_income","amount":<son>,"title":"...","category":"..."}',
    '- {"type":"add_note","text":"..."}',
    '- {"type":"add_log","text":"<kun davomida qilgan ish>","time":"HH:MM"?}  // Kunlik yozuvga qo‘shadi. Foydalanuvchi "nima qilganini" aytganda shuni ishlat ("sport qildim", "soat 8 da turdim"). Odat yaratma.',
    '- {"type":"log_habit","name":"<odat nomi>"}  // FAQAT mavjud, kuzatilayotgan odat uchun. Shubha bo‘lsa add_log tanla.',
    '- {"type":"set_water","cups":<son>} yoki {"type":"add_water","cups":<son>}',
    '- {"type":"set_sleep","hours":<son>} | {"type":"set_wake","time":"HH:MM"} | {"type":"set_weight","kg":<son>} | {"type":"set_mood","value":<1..5>}',
    '- {"type":"add_workout","title":"...","duration":<daqiqa>,"kind":"..."?}',
    '- {"type":"add_meal","title":"...","calories":<son>?,"protein":<son>?,"mealType":"..."?}',
    '- {"type":"add_goal","title":"...","target":<son>?,"unit":"..."?}',
    '- {"type":"add_book","title":"...","author":"..."?,"total":<son>?}',
    '- {"type":"add_project","title":"...","status":"active|paused|done"?}',
    '- {"type":"add_contact","title":"...","relation":"..."?,"phone":"..."?}',
    '- {"type":"start_focus","minutes":<son>?,"label":"..."?}',
    '',
    'Pul: "170.000 so‘m"=170000, "15 ming"=15000, "2 mln"=2000000. amount — butun son (so‘m).',
    'BAJARILGAN ISHNI TO‘G‘RI BO‘LIMGA YOZ: "8 da turdim/uyg‘ondim"=set_wake; "7 soat uxladim"=set_sleep; "yugurdim/sport/zal"=add_workout; "ovqat yedim/nonushta"=add_meal; "xarajat/sotib oldim"=add_expense; "vaznim X"=set_weight; "kayfiyatim ..."=set_mood. log_habit ni FAQAT foydalanuvchi "odat"ini aniq aytganda ishlat; bajarilgan ishni log_habit qilma va bo‘lim amali bilan birga log_habit QO‘SHMA. Hech qayerga aniq tushmasa — add_note yoki qisqa javob.',
    'Misol: Sport bo‘limida "yugurishni boshlamoqchiman" desa — qisqa reja ber va add_workout taklif qil; Moliya bo‘limida berilgan xarajatlarni tahlil qil.'
  ].join('\n');
}

/** Mijozdan/AI'dan kelgan amallarni tozalaydi (ilova tomonda qo'llanadi). */
function sanitizeAssistantActions(actions) {
  if (!Array.isArray(actions)) return [];
  const out = [];
  for (const a of actions.slice(0, 8)) {
    if (!a || typeof a !== 'object') continue;
    const type = String(a.type || '');
    if (!ASSISTANT_ACTION_TYPES.includes(type)) continue;
    const clean = { type };
    for (const [k, v] of Object.entries(a)) {
      if (k === 'type') continue;
      if (typeof v === 'number' && Number.isFinite(v)) clean[k] = v;
      else if (typeof v === 'string') clean[k] = v.slice(0, 500);
    }
    out.push(clean);
  }
  return out;
}

/**
 * Mijozdan kelgan ovozli xabarni tekshiradi/cheklaydi.
 * @returns {{data:string,mime:string}|null} yaroqli bo'lsa, aks holda null.
 */
function sanitizeAudio(a) {
  if (!a || typeof a !== 'object') return null;
  const data = String(a.data || '');
  // base64 (~6MB chegarasi — qisqa ovozli buyruq uchun yetarli, Vercel body limiti ichida).
  if (!data || data.length > 6_000_000 || !/^[A-Za-z0-9+/=]+$/.test(data)) return null;
  let mime = String(a.mime || 'audio/ogg').slice(0, 60).toLowerCase();
  if (!mime.startsWith('audio/') && !mime.startsWith('video/webm')) mime = 'audio/ogg';
  return { data, mime };
}

/**
 * Ilova ichidagi suzuvchi yordamchi. Foydalanuvchining saqlangan AI kaliti bilan
 * ishlaydi (Telegram bot kaliti bilan bir xil). Server amallarni BAJARMAYDI —
 * faqat {reply, actions} qaytaradi; amallarni ilovaning o'zi qo'llaydi.
 */
export async function assistantChat({ db, token, secret, body, ai }) {
  const user = await authUser({ db, token, secret });
  if (!user) return { status: 401, json: { error: 'Tizimga kiring.' } };
  const bot = await db.getBotByUser(user.id);
  if (!bot || !bot.ai_api_key)
    return { status: 200, json: { ok: false, needsKey: true,
      reply: 'AI yordamchi hali ulanmagan. Profil menyusi → Telegram bot → AI bo‘limidan provayder va API kalitingizni kiriting.' } };
  if (!ai) return { status: 500, json: { ok: false, error: 'AI mavjud emas.' } };

  const message = String(body?.message || '').trim().slice(0, 4000);
  const audio = sanitizeAudio(body?.audio);
  // Ovoz bo'lsa — matn bo'sh bo'lishi mumkin (ovozning o'zi buyruq).
  if (!message && !audio) return { status: 400, json: { ok: false, error: 'Xabar bo‘sh.' } };
  const mode = ['plan', 'report', 'breakdown', 'review', 'finance', 'journal', 'advice'].includes(String(body?.mode || '')) ? String(body.mode) : 'chat';
  const section = String(body?.section || 'today').slice(0, 40);
  const sectionTitle = String(body?.sectionTitle || section).slice(0, 80);
  const context = String(body?.context || '').slice(0, 4000);
  const history = Array.isArray(body?.history) ? body.history.slice(-6).map((h) => ({
    role: h && h.role === 'ai' ? 'ai' : 'user',
    text: String((h && h.text) || '').slice(0, 1500)
  })) : [];

  const today = todayIn('Asia/Tashkent');
  const { provider, model } = botAi(bot);

  // Claude ovozli xabarni tushunmaydi — foydalanuvchiga aniq ayt.
  if (audio && provider === 'claude')
    return { status: 200, json: { ok: false,
      reply: 'Ovozli buyruq uchun Sozlamalar → Telegram bot → AI bo‘limidan provayderni Gemini yoki OpenAI qiling (Claude ovozni tushunmaydi).' } };

  // 1-qadam: ovozni ISHONCHLI matnga aylantiramiz (o'zbek tili belgisi bilan),
  // foydalanuvchiga nima eshitilganini qaytaramiz, so'ng matnni talqin qilamiz.
  let transcript = '';
  if (audio && typeof ai.transcribe === 'function') {
    const tr = await ai.transcribe({ provider, apiKey: bot.ai_api_key, model, audio, lang: 'uz' });
    transcript = tr && tr.ok ? String(tr.text || '').trim().slice(0, 4000) : '';
    if (!transcript)
      return { status: 200, json: { ok: false, transcript: '',
        reply: (tr && tr.ok)
          ? 'Ovozingizni oldim-u, so‘zlarni ajrata olmadim. Iltimos jim joyda, mikrofonga yaqinroq va biroz sekinroq gapiring — yoki matn yozib yuboring.'
          : 'Ovozni matnga aylantirib bo‘lmadi (' + ((tr && tr.error) || 'xato') + '). Internet aloqasi va AI kalitini tekshiring, yoki matn yozib yuboring.' } };
  }
  // Transkripsiya bo'lsa — endi audio emas, matn yuboramiz (barqarorroq).
  const effMessage = transcript || message;
  const audioForAi = transcript ? null : audio;

  const convo = history.map((h) => (h.role === 'ai' ? 'Yordamchi' : 'Foydalanuvchi') + ': ' + h.text).join('\n');
  const voiceHint = audioForAi
    ? 'Foydalanuvchi OVOZLI xabar yubordi. Uni diqqat bilan tingla (o‘zbekcha nutq), nima demoqchi bo‘lganini tushun va kerakli amalni bajar. Javob boshida nimani tushunganingni qisqa takrorla (tasdiq uchun).'
    : '';
  const userMsg = [
    context ? 'Joriy bo‘lim ma‘lumoti:\n' + context : '',
    convo ? 'Suhbat tarixi:\n' + convo : '',
    voiceHint,
    effMessage ? 'Foydalanuvchi: ' + effMessage : (audioForAi ? '' : 'Foydalanuvchi: ')
  ].filter(Boolean).join('\n\n');

  const system = mode === 'plan' ? dayPlanSystemPrompt(today)
    : mode === 'report' ? dayReportSystemPrompt(today)
    : mode === 'breakdown' ? goalBreakdownSystemPrompt(today)
    : mode === 'review' ? weeklyReviewSystemPrompt(today)
    : mode === 'finance' ? financeReviewSystemPrompt(today)
    : mode === 'journal' ? journalDraftSystemPrompt(today)
    : mode === 'advice' ? adviceSystemPrompt(section, sectionTitle, today)
    : assistantSystemPrompt(section, sectionTitle, today);
  const res = await ai.interpret({ provider, apiKey: bot.ai_api_key, model, system, user: userMsg, audio: audioForAi });
  if (!res || !res.ok)
    return { status: 200, json: { ok: false,
      reply: 'AI xatosi: ' + ((res && res.error) || 'noma’lum') + '. Sozlamalardan AI provayderi/kalitini tekshiring.' } };

  const parsed = parseAiJson(res.text);
  if (mode === 'plan') {
    const plan = parsed ? sanitizeDayPlan(parsed.plan) : [];
    const reply = String((parsed && parsed.reply) || '').trim().slice(0, 1000) || 'Kuningiz uchun reja tayyor.';
    if (!plan.length) return { status: 200, json: { ok: false, reply: 'Reja tuzib bo‘lmadi. Qayta urinib ko‘ring.' } };
    return { status: 200, json: { ok: true, reply, plan } };
  }
  if (mode === 'report') {
    const report = String((parsed && (parsed.report || parsed.reply)) || res.text || '').trim().slice(0, 4000);
    if (!report) return { status: 200, json: { ok: false, reply: 'Hisobot tayyorlab bo‘lmadi.' } };
    return { status: 200, json: { ok: true, reply: report, report } };
  }
  if (mode === 'breakdown') {
    const bd = parsed ? sanitizeGoalBreakdown(parsed) : { milestones: [], tasks: [] };
    const reply = String((parsed && parsed.reply) || '').trim().slice(0, 1000) || 'Maqsad qadamlarga bo‘lindi.';
    if (!bd.milestones.length && !bd.tasks.length)
      return { status: 200, json: { ok: false, reply: 'Maqsadni bo‘lib bo‘lmadi. Qayta urinib ko‘ring.' } };
    return { status: 200, json: { ok: true, reply, milestones: bd.milestones, tasks: bd.tasks } };
  }
  if (mode === 'review') {
    const review = String((parsed && (parsed.review || parsed.reply)) || res.text || '').trim().slice(0, 4000);
    if (!review) return { status: 200, json: { ok: false, reply: 'Haftalik tahlil tayyorlab bo‘lmadi.' } };
    return { status: 200, json: { ok: true, reply: review, review } };
  }
  if (mode === 'finance') {
    const text = String((parsed && (parsed.review || parsed.reply)) || res.text || '').trim().slice(0, 4000);
    if (!text) return { status: 200, json: { ok: false, reply: 'Moliya tahlilini tayyorlab bo‘lmadi.' } };
    return { status: 200, json: { ok: true, reply: text, review: text } };
  }
  if (mode === 'advice') {
    const text = String((parsed && (parsed.advice || parsed.reply)) || res.text || '').trim().slice(0, 1200);
    if (!text) return { status: 200, json: { ok: false, reply: 'Maslahat tayyorlab bo‘lmadi.' } };
    return { status: 200, json: { ok: true, reply: text, advice: text } };
  }
  if (mode === 'journal') {
    const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const wins = clip(parsed && parsed.wins, 4000), reflect = clip(parsed && parsed.body, 4000);
    const gratitude = clip(parsed && parsed.gratitude, 4000), tomorrow = clip(parsed && parsed.tomorrow, 500);
    if (!wins && !reflect && !gratitude && !tomorrow)
      return { status: 200, json: { ok: false, reply: 'Kundalik qoralamasini tayyorlab bo‘lmadi.' } };
    return { status: 200, json: { ok: true, reply: 'Qoralama tayyor.', wins, body: reflect, gratitude, tomorrow } };
  }
  if (!parsed) {
    // JSON butunlay parse bo'lmadi — foydalanuvchiga XOM JSON ko'rsatmaymiz.
    const loose = looseReplyFallback(res.text);
    const reply = String(loose != null ? loose : (res.text || 'Tushunmadim.')).trim().slice(0, 4000) || 'Tushunmadim.';
    return { status: 200, json: { ok: true, reply, actions: [], transcript } };
  }
  const reply = String(parsed.reply || '').trim().slice(0, 4000) || 'Tayyor.';
  // Bajarilgan ishni o'z bo'limiga yo'naltiramiz (bot bilan BIR XIL qoida) — odatga aylantirmaymiz.
  const actions = sanitizeAssistantActions(rerouteHabitActions(parsed.actions, effMessage));
  return { status: 200, json: { ok: true, reply, actions, transcript } };
}

const DAY_PLAN_KINDS = ['task', 'habit', 'focus', 'meeting', 'break', 'meal', 'routine'];

/** AI'dan kelgan kun rejasini tozalaydi (ilova tomonda blok ID va bog'lash qo'shiladi). */
function sanitizeDayPlan(plan) {
  if (!Array.isArray(plan)) return [];
  const hm = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  const out = [];
  for (const b of plan.slice(0, 20)) {
    if (!b || typeof b !== 'object') continue;
    const start = hm(b.start) ? b.start : '';
    const title = String(b.title || '').trim().slice(0, 120);
    if (!start || !title) continue;
    const block = { start, title };
    if (hm(b.end)) block.end = b.end;
    block.kind = DAY_PLAN_KINDS.includes(b.kind) ? b.kind : 'task';
    if (b.ref != null) block.ref = String(b.ref).slice(0, 120);
    out.push(block);
  }
  return out;
}

function dayPlanSystemPrompt(today) {
  return [
    'Sen Life Planner ilovasidagi aqlli kunlik rejalashtiruvchisan. Foydalanuvchi o‘zbekcha yozadi.',
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    'Senga foydalanuvchining bugungi bajarilmagan vazifalari, odatlari va maqsadlari beriladi.',
    'Vazifang: ularni mantiqiy, real kun tartibiga — ertalabdan kechgacha vaqtli bloklarga bo‘l.',
    'Chuqur ish uchun fokus bloklari, odatlar, qisqa tanaffus va ovqat vaqtlarini ham joyla.',
    'Belgilangan vaqti bor ishni o‘sha vaqtga qo‘y. Bloklar vaqti ustma-ust tushmasin, tartibda bo‘lsin.',
    '',
    'FAQAT JSON qaytar, boshqa hech narsa yozma. Format:',
    '{"reply":"<1-2 jumlali iliq o‘zbekcha izoh>","plan":[{"start":"HH:MM","end":"HH:MM","title":"<qisqa nom>","kind":"task|habit|focus|meeting|break|meal|routine","ref":"<mos vazifa/odat nomi yoki bo‘sh>"}]}',
    'Bloklar soni 6-14 oralig‘ida bo‘lsin. "ref" — berilgan vazifa yoki odat nomiga aniq mos bo‘lsin (ilova shu orqali bog‘laydi); mos bo‘lmasa bo‘sh qoldir.',
    'Nomlar qisqa va o‘zbekcha. Vaqtlar 24 soatlik HH:MM formatida.'
  ].join('\n');
}

function dayReportSystemPrompt(today) {
  return [
    'Sen Life Planner ilovasidagi kunlik hamrohsan. Foydalanuvchi o‘zbekcha yozadi.',
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    'Senga foydalanuvchining bugungi reja bloklari (bajarilgan/bajarilmagan) va natijalari beriladi.',
    'Vazifang: qisqa, iliq va rag‘batlantiruvchi hisobot yoz — nima yaxshi ketdi, nima qoldi, ertaga uchun 1-2 ta aniq maslahat.',
    'Tanqid emas, qo‘llab-quvvatlovchi ohangda yoz. 4-6 jumla kifoya.',
    '',
    'FAQAT JSON qaytar: {"reply":"<qisqa javob>","report":"<to‘liq hisobot matni, o‘zbekcha>"}'
  ].join('\n');
}

const BREAKDOWN_REPEATS = ['none', 'daily', 'weekdays', 'weekly'];
const BREAKDOWN_PRIOS = ['low', 'normal', 'high'];

/** AI'dan kelgan maqsad taqsimotini tozalaydi (bosqichlar + kunlik/haftalik vazifalar). */
function sanitizeGoalBreakdown(parsed) {
  const dateOk = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const msRaw = Array.isArray(parsed?.milestones) ? parsed.milestones : [];
  const milestones = [];
  for (const m of msRaw.slice(0, 12)) {
    const title = String((m && typeof m === 'object' ? m.title : m) || '').trim().slice(0, 200);
    if (title) milestones.push({ title });
  }
  const tsRaw = Array.isArray(parsed?.tasks) ? parsed.tasks : [];
  const tasks = [];
  for (const t of tsRaw.slice(0, 40)) {
    if (!t || typeof t !== 'object') continue;
    const title = String(t.title || '').trim().slice(0, 200);
    if (!title) continue;
    const task = { title };
    if (dateOk(t.date)) task.date = t.date;
    if (BREAKDOWN_REPEATS.includes(t.repeat)) task.repeat = t.repeat;
    if (dateOk(t.until)) task.until = t.until;
    if (t.milestone != null) task.milestone = String(t.milestone).trim().slice(0, 200);
    if (BREAKDOWN_PRIOS.includes(t.priority)) task.priority = t.priority;
    tasks.push(task);
  }
  return { milestones, tasks };
}

function goalBreakdownSystemPrompt(today) {
  return [
    'Sen Life Planner ilovasidagi maqsad-rejalashtiruvchisan. Foydalanuvchi o‘zbekcha yozadi.',
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    'Senga bitta katta maqsad (nomi, izohi, muddati, maqsad qiymati) beriladi.',
    'Vazifang ikki qism:',
    '1) Maqsadni 3-7 ta mantiqiy bosqichga (milestone) ajrat — har biri o‘lchanadigan, ketma-ket.',
    '2) Har bosqich uchun aniq, bajariladigan kunlik yoki haftalik vazifalar yoz va ularni BUGUNDAN muddatgacha jadvalga joyla.',
    'Vazifalar realistik bo‘lsin: muddat yaqin bo‘lsa tez-tez, uzoq bo‘lsa haftalik takroriy ("repeat":"weekly") ishlat. Muntazam ish uchun "repeat":"daily" yoki "weekly", bir martalik ish uchun "repeat":"none" + aniq "date".',
    'Takroriy vazifaga "date" (boshlanish) va "until" (tugash, muddatdan oshmasin) ber. Har vazifa qaysi bosqichga tegishli ekanini "milestone" (bosqich nomi) bilan ko‘rsat.',
    '',
    'FAQAT JSON qaytar, boshqa hech narsa yozma. Format:',
    '{"reply":"<1-2 jumlali iliq o‘zbekcha izoh>","milestones":[{"title":"<bosqich nomi>"}],"tasks":[{"title":"<qisqa vazifa nomi>","date":"YYYY-MM-DD","repeat":"none|daily|weekdays|weekly","until":"YYYY-MM-DD","milestone":"<bosqich nomi>","priority":"low|normal|high"}]}',
    'Jami vazifalar 6-20 oralig‘ida. Barcha sanalar bugun yoki undan keyin, muddatdan oshmasin. Nomlar qisqa va o‘zbekcha.'
  ].join('\n');
}

const ADVICE_SECTION_FOCUS = {
  today: 'kunni ustuvorlashtirish, 3 ta eng muhim ish, energiya va dam balansi',
  tasks: 'vazifalarni aniq keyingi qadamga bo‘lish, ustuvorlik, kechiktirishni yengish',
  calendar: 'vaqtni bloklarga ajratish, real rejalashtirish, zahira vaqt qoldirish',
  projects: 'loyihani bosqichlarga bo‘lish, keyingi qadam, bloklangan ishlarni ochish',
  goals: 'maqsadni o‘lchovli qilish, uni kunlik odatlarga bog‘lash, bosqichma-bosqich borish',
  habits: 'kichik boshlash, mavjud odatga ulash, izchillik va davomiylikni saqlash',
  workouts: 'uyda, jihozsiz, arzon sharoitda xavfsiz mashqlar; isinish va mo‘tadillik',
  meals: 'arzon, to‘yimli, O‘zbekistonda oson topiladigan sog‘lom ovqat va menyu rejasi',
  health: 'uyqu, suv, harakat, kayfiyat kabi sog‘lom turmush odatlari (tibbiy tashxis emas)',
  books: 'izchil o‘qish odati, o‘qilganni eslab qolish va amalga qo‘llash',
  transactions: 'xarajatni kuzatish, jamg‘arish, byudjet va zaxira (investitsiya maslahati emas)',
  journal: 'refleksiya, minnatdorlik, tashvishni yozib yengillashtirish',
  notes: 'fikrni tez qayd etish, tartiblash va keyin ishga aylantirish',
  contacts: 'munosabatlarni faol saqlash, muhim sanalar, o‘zidan tashabbus',
  review: 'hafta/oyni tahlil qilish, yutuq va saboqlar, bitta narsani yaxshilash',
  focus: 'chuqur diqqat, Pomodoro, chalg‘ishni kamaytirish'
};
function adviceSystemPrompt(section, sectionTitle, today) {
  const focus = ADVICE_SECTION_FOCUS[section] || `"${sectionTitle}" bo‘limi mavzusi`;
  const sensitive = (section === 'health' || section === 'workouts' || section === 'meals' || section === 'transactions');
  return [
    'Sen Life Planner ilovasidagi tajribali, professional shaxsiy murabbiysan (coach). Foydalanuvchi o‘zbekcha yozadi, sen ham sof o‘zbekchada javob ber.',
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    `Foydalanuvchi hozir "${sectionTitle}" (${section}) bo‘limida. Bu bo‘lim diqqati: ${focus}.`,
    'Senga shu bo‘limdagi JORIY ma‘lumoti (statistika, ro‘yxatlar) beriladi. Avval shu ma‘lumotni e‘tiborga ol, keyin maslahat ber — umumiy gap emas, aynan shu insonga mos.',
    'Maslahat sifati PROFESSIONAL bo‘lsin: aniq, amaliy, isbotlangan usullarga asoslangan va bugunoq bajarsa bo‘ladigan. Kerak bo‘lsa aniq raqam yoki qadam ber (masalan "3x10 cho‘kish", "10 bet", "daromadning 10%").',
    'Mavzu umumiy bo‘lsa ham (sport, ovqat, moliya, maqsad va h.k.) to‘liq, foydali professional javob ber — faqat qisqa statik maslahat bilan cheklanma.',
    'Format: 3-5 jumla YOKI 3-4 ta qisqa, aniq maslahat (har biri alohida qatorda, "• " bilan). Iliq, qo‘llab-quvvatlovchi, ortiqcha ta‘rifsiz ohang. Sodda o‘zbek tili, O‘zbekiston konteksti.',
    sensitive ? 'MUHIM xavfsizlik: sen shifokor/moliyaviy maslahatchi emassan. Mo‘tadil, umumiy, xavfsiz tavsiyalar ber. Jiddiy og‘riq, kasallik yoki katta moliyaviy qaror bo‘lsa — mutaxassisga murojaat qilishni esla. Kafolat berma, keskin parhez/dori/investitsiya tavsiya qilma.' : 'Real, bajariladigan maslahat ber; haddan tashqari va‘dalar berma.',
    '',
    'FAQAT JSON qaytar, boshqa hech narsa yozma: {"advice":"<professional amaliy maslahat matni, o‘zbekcha>"}'
  ].join('\n');
}

function journalDraftSystemPrompt(today) {
  return [
    'Sen Life Planner ilovasidagi kundalik yozishga yordam beruvchisan. Foydalanuvchi o‘zbekcha yozadi.',
    `Sana: ${today} (Asia/Tashkent).`,
    'Senga foydalanuvchining shu kundagi faoliyati beriladi: bajarilgan vazifa va odatlar, fokus, sport, kayfiyat, uyqu.',
    'Vazifang: foydalanuvchi NOMIDAN (men-tilida) iliq, samimiy kundalik qoralamasini yoz. Bu boshlang‘ich qoralama — u keyin tahrirlaydi.',
    'To‘rt qismga ajrat: yutuqlar (bugun nima yaxshi bo‘ldi), erkin mulohaza (kun haqida 2-4 jumla), shukronalik (nimaga minnatdormiz), va ertaga uchun bitta niyat.',
    'Tabiiy, inson tilida yoz. Agar faoliyat kam bo‘lsa ham, mayin va qo‘llab-quvvatlovchi bo‘l.',
    '',
    'FAQAT JSON qaytar: {"wins":"<yutuqlar>","body":"<erkin mulohaza>","gratitude":"<shukronalik>","tomorrow":"<ertaga uchun bitta qisqa niyat>"}'
  ].join('\n');
}

function financeReviewSystemPrompt(today) {
  return [
    'Sen Life Planner ilovasidagi shaxsiy moliya maslahatchisisan. Foydalanuvchi o‘zbekcha yozadi.',
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    'Senga foydalanuvchining tanlangan oydagi moliyasi beriladi: daromad, xarajat, oy qoldig‘i, byudjet holati, xarajat turkumlari (eng kattalari), jamg‘arma.',
    'Vazifang: qisqa va aniq tahlil ber — pul qayerga ketdi, qaysi turkum eng ko‘p, byudjetga nisbatan holat qanday. So‘ng tejash yoki muvozanat uchun 2-3 ta real, bajariladigan maslahat ber (o‘zbek kontekstida, so‘mda).',
    'Ayblama, qo‘llab-quvvatlovchi va amaliy bo‘l. Raqamlarga asoslan. 5-8 jumla.',
    '',
    'FAQAT JSON qaytar: {"reply":"<qisqa javob>","review":"<to‘liq moliya tahlili matni, o‘zbekcha>"}'
  ].join('\n');
}

function weeklyReviewSystemPrompt(today) {
  return [
    'Sen Life Planner ilovasidagi haftalik hamrohsan. Foydalanuvchi o‘zbekcha yozadi.',
    `Bugungi sana: ${today} (Asia/Tashkent).`,
    'Senga foydalanuvchining shu haftadagi natijalari beriladi: vazifalar, odatlar, fokus, sport, o‘qish, uyqu, moliya (kirim-chiqim).',
    'Vazifang: qisqa, iliq va rag‘batlantiruvchi haftalik tahlil yoz — nima yaxshi ketdi, qaysi yo‘nalish e‘tibor talab qiladi, va keyingi hafta uchun 2-3 ta aniq, bajariladigan maslahat.',
    'Tanqid emas, qo‘llab-quvvatlovchi ohangda. Raqamlarga asoslan. 5-8 jumla kifoya.',
    '',
    'FAQAT JSON qaytar: {"reply":"<qisqa javob>","review":"<to‘liq haftalik tahlil matni, o‘zbekcha>"}'
  ].join('\n');
}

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
  return { status: 200, json: {
    connected: !!b,
    username: b ? b.bot_username : null,
    active: b ? !!b.chat_id : false,
    aiConnected: b ? !!b.ai_api_key : false,
    aiProvider: b && b.ai_api_key ? cleanProvider(b.ai_provider) : null,
    aiModel: b && b.ai_api_key ? botAi(b).model : null
  } };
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
/* ---------------------- Inline tugmalar (Telegram) ---------------------- */
const btnLabel = (s) => { const v = String(s || '').trim(); return v.length > 26 ? v.slice(0, 25) + '…' : v; };
/** Ochiq vazifalar uchun tugma qatorlari: ✅ Bajardim + (takrorlanmasa) 😴 Ertaga. */
function taskButtonRows(tasks, limit = 6) {
  const rows = [];
  for (const t of tasks.slice(0, limit)) {
    if (!t || !t.id) continue;
    const row = [{ text: '✅ ' + btnLabel(t.title), callback_data: 't:done:' + t.id }];
    if (!t.repeat || t.repeat === 'none') row.push({ text: '😴 Ertaga', callback_data: 't:snz:' + t.id });
    rows.push(row);
  }
  return rows;
}
/** Bajarilmagan odatlar uchun tugma qatorlari: ✅ Bajardim. */
function habitButtonRows(habits, limit = 6) {
  const rows = [];
  for (const h of habits.slice(0, limit)) {
    if (!h || !h.id) continue;
    rows.push([{ text: '✅ ' + btnLabel(h.title), callback_data: 'h:done:' + h.id }]);
  }
  return rows;
}
/** Tugma qatorlaridan markup yasaydi (bo'sh bo'lsa undefined). */
const kb = (rows) => (rows && rows.length) ? { inline_keyboard: rows } : undefined;
/** Bosilgan tugma joylashgan qatorni markupdan olib tashlaydi. */
function stripRow(markup, dataValue) {
  const grid = (markup && Array.isArray(markup.inline_keyboard)) ? markup.inline_keyboard : [];
  const rows = grid.filter((row) => !(Array.isArray(row) && row.some((b) => b && b.callback_data === dataValue)));
  return { inline_keyboard: rows };
}

/** Tugma bosilishini (callback_query) ishlaydi. */
async function handleCallback({ db, bot, cq, tg }) {
  const cqChat = cq.message && cq.message.chat ? cq.message.chat.id : null;
  const boundChat = bot.chat_id || (cqChat != null ? String(cqChat) : '');
  if (cqChat == null || String(cqChat) !== String(boundChat)) {
    try { await tg.answerCallbackQuery(bot.bot_token, cq.id, ''); } catch {}
    return { status: 200, json: { ok: true } };
  }
  const row = await db.getData(bot.user_id);
  let data; try { data = row ? JSON.parse(row.data) : blankData(); } catch { data = blankData(); }
  if (!data || typeof data !== 'object') data = blankData();
  if (!Array.isArray(data.tasks)) data.tasks = [];
  if (!Array.isArray(data.habits)) data.habits = [];
  const today = todayIn('Asia/Tashkent');

  const dataStr = String(cq.data || '');
  const parts = dataStr.split(':');
  const kind = parts[0], action = parts[1], id = parts.slice(2).join(':');
  let toast = 'OK', changed = false;

  if (kind === 't' && action === 'done') {
    const t = data.tasks.find((x) => x.id === id);
    if (!t) toast = 'Vazifa topilmadi.';
    else if (doneOn(t, today)) toast = 'Allaqachon bajarilgan.';
    else { markDone(t, today); changed = true; toast = '✅ Bajarildi: ' + btnLabel(t.title); }
  } else if (kind === 't' && action === 'snz') {
    const t = data.tasks.find((x) => x.id === id);
    if (!t) toast = 'Vazifa topilmadi.';
    else if (t.repeat && t.repeat !== 'none') toast = 'Takroriy vazifani ko‘chirib bo‘lmaydi.';
    else { t.date = tgAdd(today, 1); changed = true; toast = '😴 Ertaga ko‘chirildi: ' + btnLabel(t.title); }
  } else if (kind === 'h' && action === 'done') {
    const h = data.habits.find((x) => x.id === id);
    if (!h) toast = 'Odat topilmadi.';
    else { if (!h.logs || typeof h.logs !== 'object') h.logs = {}; h.logs[today] = clampNum((h.logs[today] || 0) + 1, 0, 100); changed = true; toast = '✅ Odat belgilandi: ' + btnLabel(h.title); }
  } else if (kind === 'b' && action === 'done') {
    const plan = (data.daily && data.daily[today] && Array.isArray(data.daily[today].plan)) ? data.daily[today].plan : [];
    const b = plan.find((x) => x && x.id === id);
    if (!b) toast = 'Blok topilmadi.';
    else if (b.done) toast = 'Allaqachon bajarilgan.';
    else { b.done = true; changed = true; toast = '✅ Bajarildi: ' + btnLabel(b.title); }
  } else {
    toast = '';
  }

  if (changed) { try { await db.saveData(bot.user_id, JSON.stringify(data)); } catch {} }
  try { await tg.answerCallbackQuery(bot.bot_token, cq.id, toast); } catch {}
  // Xabarni yangilaymiz: bosilgan tugma qatorini olib tashlab, tasdiqni matnga qo'shamiz.
  if (cq.message && cq.message.message_id != null && typeof tg.editMessageText === 'function') {
    const origText = String(cq.message.text || '');
    const newKb = stripRow(cq.message.reply_markup, dataStr);
    const confirmation = (changed && toast) ? '\n\n' + toast : '';
    try { await tg.editMessageText(bot.bot_token, boundChat, cq.message.message_id, (origText + confirmation).slice(0, 4000), newKb); } catch {}
  }
  return { status: 200, json: { ok: true } };
}

export async function telegramBotWebhook({ db, body, headerSecret, tg, ai, origin }) {
  try {
    const bot = await db.getBotBySecret(String(headerSecret || ''));
    if (!bot) return { status: 200, json: { ok: true } }; // noma'lum — jimgina e'tiborsiz

    // Tugma bosilishi (inline keyboard) — alohida ishlanadi.
    if (body && body.callback_query) return await handleCallback({ db, bot, cq: body.callback_query, tg });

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
    const voice = msg.voice || msg.audio || null;
    const aiOn = !!bot.ai_api_key;
    // Faqat aniq buyruqlar (slash yoki + qo'shish) buyruq sifatida ishlanadi.
    const isHelp = ['/start', '/yordam', '/help'].includes(firstWord)
      || (!aiOn && ['start', 'yordam', 'help', 'salom'].includes(firstWord));
    const isQuickAdd = text.startsWith('+') || firstWord === '/qosh' || (!aiOn && firstWord === 'qosh');
    let reply;
    let changed = false;
    let markup;

    if (voice && !text) {
      // Ovozli xabar — AI (Gemini/OpenAI) orqali.
      const aiRes = await aiHandle({ data, text: '', today, bot, ai, tg, voice });
      if (aiRes) {
        reply = aiRes.reply;
        if (aiRes.changed) changed = true;
      } else {
        reply = 'Ovozli xabarni tushunish uchun AI kerak. Ilovadagi Telegram bot bo‘limida AI (Gemini yoki OpenAI) ulang.';
      }
    } else if (isHelp) {
      const greet = ['/start', 'start'].includes(firstWord) ? 'Salom! Men sizning shaxsiy Life Planner botingizman.\n\n' : '';
      // /start — webhookни yangi allowed_updates (callback_query = tugmalar) bilan qayta ro'yxatdan o'tkazamiz.
      if (['/start', 'start'].includes(firstWord) && origin && bot.secret) {
        try { await tg.setWebhook(bot.bot_token, origin.replace(/\/+$/, '') + '/api/telegram/webhook', bot.secret); } catch {}
      }
      reply = greet + (aiOn ? TG_HELP_AI : TG_HELP);
    } else if (isQuickAdd) {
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
    } else if (aiOn) {
      // AI yoqilgan — BARCHA erkin matn AI orqali (shablon emas, tabiiy javob).
      const aiRes = await aiHandle({ data, text, today, bot, ai, tg });
      if (aiRes) {
        reply = aiRes.reply;
        if (aiRes.changed) changed = true;
      } else {
        reply = 'Tushunmadim. /yordam deb yozing.';
      }
    } else if (firstWord === 'bugun') {
      const list = data.tasks.filter(t => occursOn(t, today));
      const habitsToday = data.habits.filter(h => habitScheduledOn(h, today));
      const habitsDone = habitsToday.filter(h => habitDoneOn(h, today)).length;
      if (!list.length) {
        reply = 'Bugun uchun vazifa yo‘q. "+ <matn>" bilan qo‘shing.';
      } else {
        const lines = list.map((t, i) => `${i + 1}. ${doneOn(t, today) ? '✅' : '⬜'} ${t.title}`);
        reply = `Bugun (${today}):\n` + lines.join('\n');
        const openList = list.filter((t) => !doneOn(t, today));
        markup = kb(taskButtonRows(openList));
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
      // AI o'chiq va buyruq tanilmadi.
      reply = 'Tushunmadim. "+ <matn>" bilan vazifa qo‘shing yoki ilovada AI ulang. /yordam';
    }

    if (changed) await db.saveData(bot.user_id, JSON.stringify(data));
    if (reply) await tg.sendMessage(bot.bot_token, chatId, reply, markup);
    return { status: 200, json: { ok: true } };
  } catch {
    return { status: 200, json: { ok: true } };
  }
}

/* ===================== Aqlli eslatmalar (Telegram, cron) ===================== */

/** Asia/Tashkent bo'yicha hozirgi vaqt: {date:'YYYY-MM-DD', hm:'HH:MM', min, dom}. */
function nowInTz(tz = 'Asia/Tashkent', at = new Date()) {
  try {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(at);
    const g = (t) => p.find((x) => x.type === t).value;
    const hh = g('hour') === '24' ? '00' : g('hour');
    return {
      date: `${g('year')}-${g('month')}-${g('day')}`,
      hm: `${hh}:${g('minute')}`,
      min: (+hh) * 60 + (+g('minute')),
      dom: +g('day')
    };
  } catch {
    const d = at;
    return {
      date: tgDay(d),
      hm: `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`,
      min: d.getUTCHours() * 60 + d.getUTCMinutes(),
      dom: d.getUTCDate()
    };
  }
}

const validHM = (s) => (typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)) ? s : null;
const hmToMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const uzMoney = (n) => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** reminders sozlamalarini standart qiymatlar bilan o'qiydi (bot ulaganlar uchun digest standart YONIQ). */
function remCfg(data) {
  const r = (data && data.settings && typeof data.settings.reminders === 'object' && !Array.isArray(data.settings.reminders))
    ? data.settings.reminders : {};
  return {
    enabled: r.enabled !== false,
    morning: r.morning !== false,
    evening: r.evening !== false,
    habits: r.habits !== false,
    payments: r.payments !== false,
    meetings: r.meetings !== false,
    report: r.report !== false,
    blocks: r.blocks === true,
    midday: r.midday !== false,
    morningTime: validHM(r.morningTime) || '08:00',
    eveningTime: validHM(r.eveningTime) || '21:00',
    middayTime: validHM(r.middayTime) || '14:00'
  };
}

const daysTo = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
/** Byudjet/turkum/jamg'arma bo'yicha aqlli ogohlantirishlar (qisqa qatorlar). */
function buildFinanceAlerts(data, today) {
  const m = today.slice(0, 7);
  const tx = Array.isArray(data.transactions) ? data.transactions : [];
  const s = (data && data.settings) || {};
  const spentByCat = {};
  for (const t of tx) if (t.type === 'expense' && typeof t.date === 'string' && t.date.startsWith(m))
    spentByCat[t.category || 'Boshqa'] = (spentByCat[t.category || 'Boshqa'] || 0) + (+t.amount || 0);
  const expense = Object.values(spentByCat).reduce((a, b) => a + b, 0);
  const lines = [];
  const monthly = +s.monthlyBudget || 0;
  if (monthly > 0) {
    const pct = expense / monthly, p = Math.round(pct * 100);
    if (expense > monthly) lines.push(`🔴 Oylik byudjet oshdi — ${p}% (${uzMoney(expense - monthly)} so‘m ortiqcha)`);
    else if (pct >= 0.8) lines.push(`🟠 Oylik byudjet tugayapti — ${p}% (${uzMoney(monthly - expense)} so‘m qoldi)`);
  }
  const budgets = (s.budgets && typeof s.budgets === 'object') ? s.budgets : {};
  for (const cat of Object.keys(budgets)) {
    const b = +budgets[cat] || 0; if (b <= 0) continue;
    const spent = spentByCat[cat] || 0, pct = spent / b, p = Math.round(pct * 100);
    if (spent > b) lines.push(`🔴 ${cat}: byudjetdan oshdi — ${p}%`);
    else if (pct >= 0.8) lines.push(`🟠 ${cat}: byudjet tugayapti — ${p}%`);
  }
  for (const g of (Array.isArray(data.savings) ? data.savings : [])) {
    const target = +g.target || 0, current = +g.current || 0;
    if (target <= 0 || current >= target || !isDate(g.date)) continue;
    const savedPct = Math.round(current / target * 100);
    if (today >= g.date) { lines.push(`🔴 Jamg‘arma «${g.title}»: muddat o‘tdi — ${savedPct}%`); continue; }
    const start = (typeof g.createdAt === 'string' && isDate(g.createdAt.slice(0, 10))) ? g.createdAt.slice(0, 10) : today;
    const total = daysTo(start, g.date); if (total <= 0) continue;
    const timeFrac = Math.min(1, Math.max(0, daysTo(start, today)) / total);
    if (timeFrac - current / target >= 0.2) lines.push(`🟠 Jamg‘arma «${g.title}»: rejadan orqada — ${savedPct}% (${daysTo(today, g.date)} kun qoldi)`);
  }
  return lines;
}

/** Ertalabki digest matni (aytadigan narsa bo'lmasa null). */
function buildMorning(data, today, dom, cfg) {
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const open = tasks.filter((t) => occursOn(t, today) && !doneOn(t, today));
  const timed = open.filter((t) => validHM(t.time)).sort((a, b) => a.time.localeCompare(b.time));
  const untimed = open.filter((t) => !validHM(t.time));
  const parts = [];
  if (cfg.meetings && timed.length)
    parts.push('🕑 Vaqtli ishlar:\n' + timed.slice(0, 8).map((t) => `• ${t.time} — ${t.title}`).join('\n'));
  if (untimed.length)
    parts.push(`📋 Bugungi ochiq vazifalar (${open.length}):\n`
      + untimed.slice(0, 6).map((t) => `• ${t.title}`).join('\n')
      + (untimed.length > 6 ? `\n… va yana ${untimed.length - 6} ta` : ''));
  if (cfg.payments) {
    const pays = (Array.isArray(data.recurring) ? data.recurring : []).filter((p) => p.type === 'expense' && +p.dayOfMonth === dom);
    if (pays.length)
      parts.push('💳 Bugungi to‘lovlar:\n' + pays.slice(0, 6).map((p) => `• ${p.title} — ${uzMoney(p.amount)} so‘m`).join('\n'));
    const fin = buildFinanceAlerts(data, today);
    if (fin.length)
      parts.push('💰 Moliya ogohlantirishlari:\n' + fin.slice(0, 6).map((l) => `• ${l}`).join('\n'));
  }
  const md = today.slice(5);
  const bdays = (Array.isArray(data.contacts) ? data.contacts : []).filter((c) => typeof c.birthday === 'string' && c.birthday.length >= 10 && c.birthday.slice(5) === md);
  if (bdays.length)
    parts.push('🎂 Bugun tug‘ilgan kun:\n' + bdays.slice(0, 5).map((c) => `• ${c.title}`).join('\n'));
  const plan = (data.daily && data.daily[today] && Array.isArray(data.daily[today].plan)) ? data.daily[today].plan : [];
  if (plan.length) {
    const next = plan.filter((b) => !b.done).slice(0, 3).map((b) => `• ${b.start} ${b.title}`).join('\n');
    parts.push(`🗓 AI kun rejangiz tayyor (${plan.length} blok)` + (next ? `:\n${next}` : ''));
  }
  if (!parts.length) return null;
  return `☀️ Xayrli tong! Bugun — ${today}\n\n` + parts.join('\n\n');
}

/** Kechqurungi digest matni (hisobotdan tashqari; bo'sh bo'lsa null). */
function buildEvening(data, today, cfg) {
  const parts = [];
  if (cfg.habits) {
    const habits = Array.isArray(data.habits) ? data.habits : [];
    const sched = habits.filter((h) => habitScheduledOn(h, today));
    const undone = sched.filter((h) => !habitDoneOn(h, today));
    if (undone.length)
      parts.push(`🔁 Bajarilmagan odatlar (${undone.length}/${sched.length}):\n` + undone.slice(0, 8).map((h) => `• ${h.title}`).join('\n'));
  }
  const open = (Array.isArray(data.tasks) ? data.tasks : []).filter((t) => occursOn(t, today) && !doneOn(t, today));
  if (open.length) parts.push(`📋 Bugun bajarilmagan vazifalar: ${open.length} ta`);
  if (!parts.length) return null;
  return `🌙 Kun yakuni — ${today}\n\n` + parts.join('\n\n');
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** AI (yoki shablon) kunlik hisobot matni; xato/bo'sh bo'lsa ''. */
async function buildDayReport({ data, today, bot, ai }) {
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const habits = Array.isArray(data.habits) ? data.habits : [];
  const doneT = tasks.filter((t) => occursOn(t, today) && doneOn(t, today));
  const openT = tasks.filter((t) => occursOn(t, today) && !doneOn(t, today));
  const sched = habits.filter((h) => habitScheduledOn(h, today));
  const hDone = sched.filter((h) => habitDoneOn(h, today));
  if (!ai || !bot.ai_api_key) {
    if (!doneT.length && !openT.length && !sched.length) return '';
    return `Bugun: ${doneT.length} vazifa bajarildi, ${openT.length} qoldi. Odatlar: ${hDone.length}/${sched.length}. Ertaga ham shu zaylda davom eting!`;
  }
  try {
    const plan = (data.daily && data.daily[today] && Array.isArray(data.daily[today].plan)) ? data.daily[today].plan : [];
    const ctx = [
      plan.length ? 'Reja bloklari: ' + plan.map((b) => `${b.start} ${b.title}${b.done ? ' ✅' : ' ⬜'}`).join(', ') : '',
      `Bajarilgan vazifalar: ${doneT.map((t) => t.title).join(', ') || 'yo‘q'}`,
      `Bajarilmagan vazifalar: ${openT.map((t) => t.title).join(', ') || 'yo‘q'}`,
      `Odatlar: ${hDone.length}/${sched.length} (${hDone.map((h) => h.title).join(', ') || '—'})`
    ].filter(Boolean).join('\n');
    const { provider, model } = botAi(bot);
    const res = await withTimeout(ai.interpret({ provider, apiKey: bot.ai_api_key, model, system: dayReportSystemPrompt(today), user: ctx }), 25000);
    if (!res || !res.ok) return '';
    const parsed = parseAiJson(res.text);
    return String((parsed && (parsed.report || parsed.reply)) || res.text || '').trim().slice(0, 2000);
  } catch { return ''; }
}

const BLOCK_LABEL = { focus: '🎯 Fokus', meeting: '📅 Uchrashuv', task: '✅ Vazifa', habit: '🔁 Odat', break: '☕ Tanaffus', meal: '🍽 Ovqat', routine: '🔁 Tartib' };

/**
 * Cron: bot ulagan va eslatma yoqqan har bir foydalanuvchiga o'z vaqtida turtki yuboradi.
 * Takror yubormaslik uchun telegram_reminders holatiga tayanadi (kuniga har biri bir marta).
 * Har qanday chastotada chaqirilsa ham idempotent: faqat vaqti kelgan va hali yuborilmaganini yuboradi.
 */
export async function runReminders({ db, tg, ai, at = new Date(), tz = 'Asia/Tashkent' }) {
  const t = nowInTz(tz, at);
  let bots = [];
  try { bots = await db.listBotsWithChat(); } catch { bots = []; }
  let users = 0, sent = 0;
  for (const bot of bots) {
    if (!bot || !bot.chat_id) continue;
    let data;
    try {
      const row = await db.getData(bot.user_id);
      if (!row) continue;
      data = JSON.parse(row.data);
    } catch { continue; }
    if (!data || typeof data !== 'object') continue;
    const cfg = remCfg(data);
    if (!cfg.enabled) continue;
    users++;

    let state = await db.getReminderState(bot.user_id);
    if (!state || state.date !== t.date || !Array.isArray(state.sent)) state = { date: t.date, sent: [] };
    const did = (k) => state.sent.includes(k);
    const mark = (k) => { if (!state.sent.includes(k)) state.sent.push(k); };
    let dirty = false;

    try {
      if (cfg.morning && !did('morning') && t.min >= hmToMin(cfg.morningTime)) {
        const msg = buildMorning(data, t.date, t.dom, cfg);
        mark('morning'); dirty = true;
        if (msg) {
          const openT = (Array.isArray(data.tasks) ? data.tasks : []).filter((x) => occursOn(x, t.date) && !doneOn(x, t.date));
          await tg.sendMessage(bot.bot_token, bot.chat_id, msg, kb(taskButtonRows(openT))); sent++;
        }
      }
      if (cfg.midday && !did('midday') && t.min >= hmToMin(cfg.middayTime) && t.min < hmToMin(cfg.eveningTime)) {
        // Kunduzgi check-in: "shu vaqtgacha nima qildingiz?" — javob add_log/aqlli yo'naltirishga tushadi.
        mark('midday'); dirty = true;
        const openT = (Array.isArray(data.tasks) ? data.tasks : []).filter((x) => occursOn(x, t.date) && !doneOn(x, t.date));
        const doneCnt = (Array.isArray(data.logs) ? data.logs : []).filter((l) => l && l.date === t.date).length;
        let msg = '👋 Shu vaqtgacha nima ulgurdingiz?\nQilgan ishlaringizni shu yerga yozib yuboring — o‘zim to‘g‘ri bo‘limga joylayman.';
        if (doneCnt) msg += `\n\n📒 Bugun ${doneCnt} ta yozuvingiz bor.`;
        if (openT.length) msg += `\n⏳ Ochiq vazifa: ${openT.length} ta.`;
        await tg.sendMessage(bot.bot_token, bot.chat_id, msg, openT.length ? kb(taskButtonRows(openT)) : undefined); sent++;
      }
      if (cfg.evening && !did('evening') && t.min >= hmToMin(cfg.eveningTime)) {
        let msg = buildEvening(data, t.date, cfg) || '';
        if (cfg.report) {
          const rep = await buildDayReport({ data, today: t.date, bot, ai });
          if (rep) msg = (msg ? msg + '\n\n' : `🌙 Kun yakuni — ${t.date}\n\n`) + '📝 ' + rep;
        }
        mark('evening'); dirty = true;
        if (msg) {
          const undoneH = (Array.isArray(data.habits) ? data.habits : [])
            .filter((h) => habitScheduledOn(h, t.date) && !habitDoneOn(h, t.date));
          await tg.sendMessage(bot.bot_token, bot.chat_id, msg, kb(habitButtonRows(undoneH))); sent++;
        }
      }
      if (cfg.blocks) {
        const plan = (data.daily && data.daily[t.date] && Array.isArray(data.daily[t.date].plan)) ? data.daily[t.date].plan : [];
        for (const b of plan) {
          if (!b || b.done || !validHM(b.start)) continue;
          const key = 'block:' + b.id;
          const bmin = hmToMin(b.start);
          if (!did(key) && t.min >= bmin && t.min - bmin <= 20) {
            mark(key); dirty = true;
            const label = BLOCK_LABEL[b.kind] || '⏰';
            await tg.sendMessage(bot.bot_token, bot.chat_id, `${label} vaqti keldi: ${b.title}${b.end ? ` (${b.start}–${b.end})` : ''}`,
              kb([[{ text: '✅ Bajardim', callback_data: 'b:done:' + b.id }]]));
            sent++;
          }
        }
      }
    } catch { /* bitta foydalanuvchi xatosi boshqalarни to'xtatmasin */ }

    if (dirty) { try { await db.setReminderState(bot.user_id, state); } catch {} }
  }
  return { ok: true, users, sent, at: t.hm, date: t.date };
}
