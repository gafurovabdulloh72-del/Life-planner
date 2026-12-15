/**
 * Server (akkaunt) mijozi — ko'prik Telegram chatiga bog'langan akkauntning
 * ma'lumotini to'g'ridan-to'g'ri serverdan o'qiydi/yozadi. Shu tufayli
 * Mac ilovasi ochiq bo'lmasa ham Telegram → akkaunt sinxron ishlaydi.
 *
 * Endpointlar BRIDGE_SECRET bilan himoyalangan (x-bridge-secret sarlavhasi).
 */
import { Core } from './store.js';

/** Server rejimi yoqilganmi (apiBase va bridgeSecret bor). */
export function serverEnabled(cfg) {
  return !!(cfg.apiBase && cfg.bridgeSecret);
}

/** Tarmoq/5xx xatolarini "vaqtincha" deb belgilaydi — index.js qayta uradi. */
function transient(message, retryAfter) {
  const e = new Error(message);
  e.transient = true;
  if (retryAfter) e.retryAfter = retryAfter;
  return e;
}

async function call(cfg, pathPart, { method = 'GET', body } = {}) {
  const url = cfg.apiBase + pathPart;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-bridge-secret': cfg.bridgeSecret
      },
      body: body != null ? JSON.stringify(body) : undefined
    });
  } catch (e) {
    throw transient('Serverga ulanib bo‘lmadi: ' + e.message);
  }
  if (res.status >= 500) throw transient(`Server xatosi (${res.status}).`);
  let json = {};
  try { json = await res.json(); } catch {}
  if (!res.ok) {
    const err = new Error(json.error || `Server rad etdi (${res.status}).`);
    err.status = res.status;
    throw err;
  }
  return json;
}

/** Foydalanuvchi bergan kodni shu chatга bog'laydi. */
export async function confirmLink(cfg, code, chatId) {
  return call(cfg, '/api/telegram/confirm', { method: 'POST', body: { code, chatId } });
}

/** Chatga bog'langan akkauntning ma'lumotini oladi. 404 bo'lsa null (ulanmagan). */
export async function getData(cfg, chatId) {
  try {
    const r = await call(cfg, `/api/telegram/data?chatId=${encodeURIComponent(chatId)}`);
    return { db: Core.validate(r.data || Core.blank()), updatedAt: r.updatedAt || null };
  } catch (e) {
    if (e.status === 404) return null;   // chat akkauntga ulanmagan
    throw e;
  }
}

/** Chatga bog'langan akkauntga ma'lumotni saqlaydi. */
export async function putData(cfg, chatId, db) {
  Core.validate(db);
  return call(cfg, '/api/telegram/data', { method: 'PUT', body: { chatId, data: db } });
}

const clone = (x) => JSON.parse(JSON.stringify(x));

/**
 * Serverga saqlaydigan "do'kon" — makeLocalStore bilan bir xil interfeys,
 * lekin ma'lumot bitta chatga bog'langan akkauntning serverdagi nusxasi.
 * read(): db | commit(fn) -> {result, changed, undoRef} | undo(undoRef).
 */
export function makeServerStore(cfg, chatId) {
  return {
    kind: 'server',
    async read() {
      const r = await getData(cfg, chatId);
      if (!r) throw notLinked();
      return r.db;
    },
    async commit(fn) {
      const r = await getData(cfg, chatId);
      if (!r) throw notLinked();
      const prev = clone(r.db);
      const result = fn(r.db);
      const changed = !!(result.done && result.done.length);
      if (changed) await putData(cfg, chatId, r.db);
      return { result, changed, undoRef: changed ? prev : null };
    },
    async undo(undoRef) {
      if (!undoRef) throw new Error('Qaytaradigan holat topilmadi.');
      await putData(cfg, chatId, Core.validate(undoRef));
      return 'Oxirgi o‘zgarish bekor qilindi.';
    }
  };
}

function notLinked() {
  return new Error('Bu chat hali akkauntga ulanmagan. Dasturda kod oling va menga "/ulash KOD" deb yozing.');
}
