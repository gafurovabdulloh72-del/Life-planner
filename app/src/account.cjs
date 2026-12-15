/**
 * Akkaunt — asosiy jarayonda ishlaydi (interfeys oflayn: connect-src 'none').
 * Serverga kirish/ro'yxatdan o'tish va token saqlash shu yerda.
 */
const fs = require('node:fs');
const path = require('node:path');

/** server.json dan API manzilini oladi (env bilan almashtirish mumkin). */
function loadApiBase(appRoot) {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(path.join(appRoot, 'server.json'), 'utf8')); } catch {}
  const base = process.env.LIFE_PLANNER_API || cfg.apiBase || '';
  return String(base).replace(/\/+$/, '');
}

/** Saqlangan tokenni o'qiydi: {token, user} yoki null. */
function readAccount(file) {
  try {
    const a = JSON.parse(fs.readFileSync(file, 'utf8'));
    return a && a.token ? a : null;
  } catch { return null; }
}

/** Tokenni atomik va faqat egasi o'qiy oladigan qilib saqlaydi. */
function saveAccount(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ token: data.token, user: data.user || null }, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

/** Chiqish — tokenni o'chiradi. */
function clearAccount(file) {
  try { fs.unlinkSync(file); } catch {}
}

/** Bitta HTTP chaqiruv. Tarmoq xatosi — yiqilish emas, tushunarli javob. */
async function api(apiBase, pathname, { method = 'GET', token, body } = {}) {
  if (!apiBase) return { ok: false, status: 0, json: { error: 'Server manzili sozlanmagan.' }, networkError: true };
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = 'Bearer ' + token;
  let res;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      res = await fetch(apiBase + pathname, {
        method, headers,
        body: body != null ? JSON.stringify(body) : undefined,
        signal: ctrl.signal
      });
    } finally { clearTimeout(timer); }
  } catch (e) {
    return { ok: false, status: 0, json: { error: 'Serverga ulanib bo‘lmadi.' }, networkError: true };
  }
  let json = {};
  try { json = await res.json(); } catch {}
  return { ok: res.ok, status: res.status, json };
}

const register = (apiBase, { email, password, name }) =>
  api(apiBase, '/api/register', { method: 'POST', body: { email, password, name } });

const login = (apiBase, { email, password }) =>
  api(apiBase, '/api/login', { method: 'POST', body: { email, password } });

const me = (apiBase, token) =>
  api(apiBase, '/api/me', { method: 'GET', token });

const pullData = (apiBase, token) =>
  api(apiBase, '/api/data', { method: 'GET', token });

const pushData = (apiBase, token, data) =>
  api(apiBase, '/api/data', { method: 'PUT', token, body: { data } });

module.exports = {
  loadApiBase, readAccount, saveAccount, clearAccount,
  api, register, login, me, pullData, pushData
};
