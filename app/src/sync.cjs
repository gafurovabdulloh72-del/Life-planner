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

  // Birinchi sinxron yoki ziddiyat.
  if (baseHash == null) {
    // Mahalliy bo'sh bo'lsa — serverni qabul qilamiz (yangi qurilma).
    if (isEmpty(localData)) return { action: 'adopt', reason: 'first-local-empty', localHash, serverHash };
    return { action: 'push', reason: 'first-local-wins', localHash, serverHash };
  }
  // Ikkala tomon ham o'zgargan — joriy qurilma ustun (last-writer-wins).
  return { action: 'push', reason: 'conflict-local-wins', localHash, serverHash };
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

module.exports = { hashData, isEmpty, reconcile, readMeta, writeMeta, COLLECTIONS };
