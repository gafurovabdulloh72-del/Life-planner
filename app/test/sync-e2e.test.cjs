'use strict';
/**
 * Uchdan-uchiga (end-to-end) sinxronlash sinovi.
 *
 * Boshqa sync testlaridan farqi:
 *   - sync.test.cjs       — faqat sof reconcile() mantig'i (tarmoqsiz).
 *   - web .../backend.test — server handlerlari (HTTP'siz, to'g'ridan-to'g'ri).
 *   - BU test             — haqiqiy HTTP orqali: app/src/account.cjs mijozi,
 *                           haqiqiy server handlerlari va baza, hamda
 *                           sync.cjs qarorlari bir xil oqimda birga ishlaydi.
 *
 * Oqim: lokal dev server ko'tariladi (xotiradagi sqlite), ikkita "qurilma"
 * bitta akkaunt ostida push/pull qiladi va reconcile() ularni moslaydi.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const path = require('node:path');

const account = require('../src/account.cjs');
const sync = require('../src/sync.cjs');
const Core = require('../src/ui/core.js');

const WEB_LIB = path.join(__dirname, '..', '..', 'web', 'lib');
const SECRET = 'e2e-secret-' + Date.now();

let server, apiBase, closeDb;

/** Serverni ko'taradi: xotiradagi bitta sqlite bazasi barcha so'rovlar uchun. */
before(async () => {
  const { openDb } = await import(path.join(WEB_LIB, 'db.mjs'));
  const H = await import(path.join(WEB_LIB, 'handlers.mjs'));
  const db = await openDb({ file: ':memory:' });
  closeDb = () => { try { db.close && db.close(); } catch {} };

  async function readBody(req) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    if (!chunks.length) return {};
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return {}; }
  }
  const token = (req) => {
    const h = req.headers['authorization'] || '';
    return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  };
  const send = (res, { status, json }) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(json));
  };

  server = http.createServer(async (req, res) => {
    try {
      const url = req.url.split('?')[0];
      if (url === '/api/register' && req.method === 'POST') {
        return send(res, await H.register({ db, body: await readBody(req), secret: SECRET }));
      }
      if (url === '/api/login' && req.method === 'POST') {
        return send(res, await H.login({ db, body: await readBody(req), secret: SECRET }));
      }
      if (url === '/api/me' && req.method === 'GET') {
        return send(res, await H.me({ db, token: token(req), secret: SECRET }));
      }
      if (url === '/api/data' && req.method === 'GET') {
        return send(res, await H.getData({ db, token: token(req), secret: SECRET }));
      }
      if (url === '/api/data' && (req.method === 'PUT' || req.method === 'POST')) {
        return send(res, await H.putData({ db, body: await readBody(req), token: token(req), secret: SECRET }));
      }
      send(res, { status: 404, json: { error: 'topilmadi' } });
    } catch (e) {
      send(res, { status: 500, json: { error: String(e && e.message || e) } });
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  apiBase = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) await new Promise((r) => server.close(r));
  closeDb && closeDb();
});

function withTask(title = 'Birinchi vazifa') {
  const d = Core.blank();
  d.tasks.push({ id: 't1', title, date: '2026-12-15' });
  return d;
}

test('server bo\'sh javob beradi, token yo\'q bo\'lsa rad etadi', async () => {
  const noAuth = await account.pullData(apiBase, 'yaroqsiz-token');
  assert.equal(noAuth.status, 401);
});

test('to\'liq oqim: ro\'yxatdan o\'tish → push → ikkinchi qurilma adopt → o\'zgarish → adopt → ziddiyat', async () => {
  const email = `e2e+${Date.now()}@test.uz`;
  const password = 'Parol12345';

  // --- Qurilma A: ro'yxatdan o'tadi ---
  const reg = await account.register(apiBase, { email, password, name: 'Abdulloh' });
  assert.equal(reg.status, 201, 'ro\'yxatdan o\'tish muvaffaqiyatli');
  const tokenA = reg.json.token;
  assert.ok(tokenA, 'token keldi');

  // --- Qurilma A: lokalda ma'lumot bor, server bo'sh → push ---
  const localA = withTask();
  const pull0 = await account.pullData(apiBase, tokenA);
  assert.equal(pull0.json.data, null, 'server hali bo\'sh');

  const d0 = sync.reconcile({ localData: localA, baseHash: null, server: { data: pull0.json.data, updatedAt: pull0.json.updatedAt } });
  assert.equal(d0.action, 'push');
  assert.equal(d0.reason, 'server-empty');

  const push0 = await account.pushData(apiBase, tokenA, localA);
  assert.equal(push0.status, 200, 'push muvaffaqiyatli');
  assert.ok(push0.json.updatedAt);
  const baseA = d0.localHash; // kelishilgan holat xeshi

  // --- Qurilma B: shu akkauntga kiradi, lokal bo'sh ---
  const login = await account.login(apiBase, { email, password });
  assert.equal(login.status, 200);
  const tokenB = login.json.token;

  const pullB = await account.pullData(apiBase, tokenB);
  assert.ok(pullB.json.data, 'server endi ma\'lumotli');
  assert.equal(pullB.json.data.tasks.length, 1);
  // Tarmoq orqali o'tib ham xesh bir xil qoladi (barqaror serializatsiya).
  assert.equal(sync.hashData(pullB.json.data), sync.hashData(localA), 'xesh tarmoqdan keyin ham mos');

  const dB = sync.reconcile({ localData: Core.blank(), baseHash: null, server: { data: pullB.json.data, updatedAt: pullB.json.updatedAt } });
  assert.equal(dB.action, 'adopt', 'yangi qurilma serverni qabul qiladi');
  const localB = pullB.json.data; // B qabul qildi
  const baseB = dB.serverHash;

  // --- Qurilma A: ma'lumotni o'zgartiradi va push qiladi ---
  localA.notes.push({ id: 'n1', title: 'A dan eslatma' });
  const dA2 = sync.reconcile({ localData: localA, baseHash: baseA, server: { data: pullB.json.data, updatedAt: pullB.json.updatedAt } });
  assert.equal(dA2.action, 'push');
  assert.equal(dA2.reason, 'local-newer');
  const push1 = await account.pushData(apiBase, tokenA, localA);
  assert.equal(push1.status, 200);

  // --- Qurilma B: qayta pull qiladi, lokal o'zgarmagan → adopt ---
  const pullB2 = await account.pullData(apiBase, tokenB);
  const dB2 = sync.reconcile({ localData: localB, baseHash: baseB, server: { data: pullB2.json.data, updatedAt: pullB2.json.updatedAt } });
  assert.equal(dB2.action, 'adopt', 'B server yangiligini qabul qiladi');
  assert.equal(dB2.reason, 'server-newer');
  assert.equal(pullB2.json.data.notes.length, 1, 'A ning eslatmasi B ga yetib keldi');

  // --- Ziddiyat: ikkala tomon ham o'zgargan → lokal ustun (push) ---
  const localConflict = JSON.parse(JSON.stringify(pullB2.json.data));
  localConflict.tasks[0].title = 'B tomondan o\'zgartirildi';
  const serverSide = JSON.parse(JSON.stringify(pullB2.json.data));
  serverSide.tasks[0].title = 'A tomondan o\'zgartirildi';
  const dConf = sync.reconcile({ localData: localConflict, baseHash: sync.hashData(pullB2.json.data), server: { data: serverSide, updatedAt: 'keyinroq' } });
  assert.equal(dConf.action, 'push');
  assert.equal(dConf.reason, 'conflict-local-wins');
});

test('server qaytargan ma\'lumot aylanib kelganda aynan saqlanadi (round-trip)', async () => {
  const email = `rt+${Date.now()}@test.uz`;
  const reg = await account.register(apiBase, { email, password: 'Parol12345' });
  const token = reg.json.token;

  const data = withTask('Round-trip');
  data.daily['2026-12-15'] = { water: 5, mood: 'yaxshi' };
  await account.pushData(apiBase, token, data);
  const back = await account.pullData(apiBase, token);
  assert.deepEqual(back.json.data, data, 'push qilingan ma\'lumot pull\'da aynan qaytadi');
});
