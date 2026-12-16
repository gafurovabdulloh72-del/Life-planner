/**
 * Sinxronizatsiya mantig'i — asosiy jarayonda ishlaydi (interfeys oflayn).
 * Qurilma mahalliy fayl bilan ishlaydi; bu yer uni server nusxasi bilan
 * solishtiradi va qaysi tomon yangi ekanini aniqlaydi.
 *
 * reconcile() — sof funksiya (tarmoqsiz), test qilinadi. Qaror:
 *   push   — mahalliy ma'lumotni serverga yuborish
 *   adopt  — server ma'lumotini qabul qilish (mahalliy faylga yozish)
 *   noop   — ikkala tomon bir xil
 */
const crypto = require('node:crypto');

/** Ma'lumotning barqaror xeshi (kalit tartibi blank() dan barqaror). */
function hashData(data) {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

const COLLECTIONS = [
  'tasks', 'habits', 'projects', 'goals', 'workouts', 'meals',
  'transactions', 'books', 'journal', 'notes', 'contacts', 'focusSessions',
  'savings', 'debts', 'recurring'
];

/** Foydalanuvchi kiritgan hech narsa yo'qmi (yangi, bo'sh o'rnatma). */
function isEmpty(data) {
  if (!data || typeof data !== 'object') return true;
  for (const k of COLLECTIONS) {
    if (Array.isArray(data[k]) && data[k].length > 0) return false;
  }
  if (data.daily && typeof data.daily === 'object' && Object.keys(data.daily).length > 0) return false;
  if (data.focus && data.focus.running) return false;
  return true;
}

/**
 * Qarorni hisoblaydi.
 * @param localData  qurilmadagi joriy ma'lumot
 * @param baseHash   oxirgi kelishilgan holat xeshi (yo'q bo'lsa null)
 * @param server     { data, updatedAt } — data null bo'lsa serverda hali yo'q
 * @returns { action:'push'|'adopt'|'noop', reason, localHash, serverHash }
 */
function reconcile({ localData, baseHash, server }) {
  const localHash = hashData(localData);
  const serverHasData = server && server.data != null;
  const serverHash = serverHasData ? hashData(server.data) : null;

  // Server bo'sh — mahalliyni yuboramiz (bo'sh bo'lsa ham zarari yo'q).
  if (!serverHasData) {
    if (isEmpty(localData)) return { action: 'noop', reason: 'both-empty', localHash, serverHash };
    return { action: 'push', reason: 'server-empty', localHash, serverHash };
  }

  // Ikkala tomon aynan bir xil.
  if (localHash === serverHash) return { action: 'noop', reason: 'equal', localHash, serverHash };

  const localChanged = baseHash == null ? !isEmpty(localData) : localHash !== baseHash;
  const serverChanged = baseHash == null ? true : serverHash !== baseHash;

  if (!localChanged && serverChanged) return { action: 'adopt', reason: 'server-newer', localHash, serverHash };
  if (localChanged && !serverChanged) return { action: 'push', reason: 'local-newer', localHash, serverHash };

  // Birinchi sinxron yoki ziddiyat — hech qanday ma'lumotni yo'qotmaymiz.
  if (baseHash == null) {
    // Mahalliy bo'sh bo'lsa — serverni qabul qilamiz (yangi qurilma).
    if (isEmpty(localData)) return { action: 'adopt', reason: 'first-local-empty', localHash, serverHash };
    // Umumiy asos yo'q, ikkala tomonda ham ma'lumot bor (masalan zaxiradan
    // tiklangan yoki qayta kirilgan). Mahalliy eskirgan bo'lishi mumkin, shuning
    // uchun serverni ustun qilib BIRLASHTIRAMIZ — hech biri o'chirilmaydi.
    const merged = mergeData(localData, server.data, false);
    return { action: 'merge', reason: 'first-merge', localHash, serverHash, data: merged, dataHash: hashData(merged) };
  }
  // Ikkala tomon ham asosdan beri o'zgargan — birlashtiramiz (joriy qurilma
  // bir xil ID ziddiyatida ustun, lekin server-only yozuvlar ham saqlanadi).
  const merged = mergeData(localData, server.data, true);
  return { action: 'merge', reason: 'conflict-merge', localHash, serverHash, data: merged, dataHash: hashData(merged) };
}

/**
 * Ikkita to'plamni ID bo'yicha birlashtiradi. Hech qaysi yozuv o'chmaydi;
 * bir xil ID uch(ziddiyat) preferLocal tomoni ustun.
 */
function mergeCollections(localArr, serverArr, preferLocal) {
  const lo = Array.isArray(localArr) ? localArr : [];
  const se = Array.isArray(serverArr) ? serverArr : [];
  const base = preferLocal ? se : lo;   // past ustunlik — avval
  const top = preferLocal ? lo : se;    // yuqori ustunlik — ustiga yoziladi
  const map = new Map();
  const order = [];
  const put = (r) => {
    if (!r || typeof r !== 'object' || r.id == null) return;
    if (!map.has(r.id)) order.push(r.id);
    map.set(r.id, r);
  };
  for (const r of base) put(r);
  for (const r of top) put(r);
  return order.map((id) => map.get(id));
}

/**
 * Mahalliy va server ma'lumotini xavfsiz birlashtiradi:
 *  - har bir to'plam ID bo'yicha birlashtiriladi (yo'qotishsiz),
 *  - `daily` sana kalitlari birlashtiriladi,
 *  - sozlamalar/fokus kabi skalyar qismlar ustun tomonniki.
 * @param preferLocal  ziddiyatda qaysi tomon ustun (true=mahalliy, false=server)
 */
function mergeData(localData, serverData, preferLocal) {
  const local = localData && typeof localData === 'object' ? localData : {};
  const server = serverData && typeof serverData === 'object' ? serverData : {};
  const pref = preferLocal ? local : server;
  const other = preferLocal ? server : local;
  const out = {};
  // Yuqori darajadagi skalyar/obyekt kalitlar — ustun tomon ustivor.
  for (const k of Object.keys({ ...other, ...pref })) {
    out[k] = pref[k] !== undefined ? pref[k] : other[k];
  }
  // To'plamlar — ID bo'yicha birlashma.
  for (const k of COLLECTIONS) {
    out[k] = mergeCollections(local[k], server[k], preferLocal);
  }
  // `daily` — sana kalitlari bo'yicha birlashma, ziddiyatda ustun tomon.
  const ld = local.daily && typeof local.daily === 'object' && !Array.isArray(local.daily) ? local.daily : {};
  const sd = server.daily && typeof server.daily === 'object' && !Array.isArray(server.daily) ? server.daily : {};
  out.daily = preferLocal ? { ...sd, ...ld } : { ...ld, ...sd };
  return out;
}

/* --- qurilmadagi sinxron meta fayli --- */
const fs = require('node:fs');
function readMeta(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch { return {}; }
}
function writeMeta(file, meta) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(meta, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

module.exports = { hashData, isEmpty, reconcile, mergeData, mergeCollections, readMeta, writeMeta, COLLECTIONS };
