import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, signToken, verifyToken, normalizeEmail, randomToken, sha256 } from '../auth.mjs';
import { openDb } from '../db.mjs';
import {
  register, login, me, putData, getData, adminUsers,
  logoutAll, telegramLinkCode, telegramStatus, telegramUnlink,
  telegramConfirm, bridgeGetData, bridgePutData
} from '../handlers.mjs';

const SECRET = 'test-secret-123';

test('parol hash va tekshirish', () => {
  const h = hashPassword('Parol12345');
  assert.ok(h.startsWith('scrypt$'));
  assert.equal(verifyPassword('Parol12345', h), true);
  assert.equal(verifyPassword('boshqa', h), false);
  assert.notEqual(hashPassword('x12345678'), hashPassword('x12345678'), 'tuz tasodifiy');
});

test('token imzolash va tekshirish', () => {
  const t = signToken({ uid: 'u1' }, SECRET);
  assert.equal(verifyToken(t, SECRET).uid, 'u1');
  assert.equal(verifyToken(t, 'boshqa-secret'), null, 'boshqa secret rad etiladi');
  assert.equal(verifyToken(t + 'x', SECRET), null, 'buzilgan token rad etiladi');
});

test('muddati o‘tgan token rad etiladi', () => {
  const t = signToken({ uid: 'u1' }, SECRET, -10);
  assert.equal(verifyToken(t, SECRET), null);
});

test('email normallashtirish', () => {
  assert.equal(normalizeEmail('  A@B.Com '), 'a@b.com');
  assert.equal(normalizeEmail('yomon'), null);
  assert.equal(normalizeEmail(''), null);
});

async function freshDb() { return openDb({ file: ':memory:' }); }

test('ro‘yxatdan o‘tish → kirish → me', async () => {
  const db = await freshDb();
  const r = await register({ db, body: { email: 'a@b.com', password: 'Parol12345', name: 'Abdulloh' }, secret: SECRET });
  assert.equal(r.status, 201);
  assert.ok(r.json.token);
  assert.equal(r.json.user.email, 'a@b.com');
  assert.equal(r.json.user.name, 'Abdulloh');

  const l = await login({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  assert.equal(l.status, 200);
  assert.ok(l.json.token);

  const m = await me({ db, token: l.json.token, secret: SECRET });
  assert.equal(m.status, 200);
  assert.equal(m.json.user.email, 'a@b.com');
});

test('bir xil email ikki marta ro‘yxatdan o‘tmaydi', async () => {
  const db = await freshDb();
  await register({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  const r = await register({ db, body: { email: 'A@B.com', password: 'Boshqa12345' }, secret: SECRET });
  assert.equal(r.status, 409);
});

test('qisqa parol rad etiladi', async () => {
  const db = await freshDb();
  const r = await register({ db, body: { email: 'a@b.com', password: '123' }, secret: SECRET });
  assert.equal(r.status, 400);
});

test('noto‘g‘ri parol bilan kirib bo‘lmaydi', async () => {
  const db = await freshDb();
  await register({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  const r = await login({ db, body: { email: 'a@b.com', password: 'xato' }, secret: SECRET });
  assert.equal(r.status, 401);
});

test('mavjud bo‘lmagan foydalanuvchi — bir xil xato (vaqt sizmaydi)', async () => {
  const db = await freshDb();
  const r = await login({ db, body: { email: 'yoq@b.com', password: 'nimadir123' }, secret: SECRET });
  assert.equal(r.status, 401);
  assert.match(r.json.error, /noto/);
});

test('ma‘lumotni saqlash va olish (sinxronlash)', async () => {
  const db = await freshDb();
  const reg = await register({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  const token = reg.json.token;

  const g0 = await getData({ db, token, secret: SECRET });
  assert.equal(g0.json.data, null);

  const payload = { tasks: [{ id: 't1', title: 'Sinov' }], settings: { name: 'Abdulloh' } };
  const p = await putData({ db, body: { data: payload }, token, secret: SECRET });
  assert.equal(p.status, 200);
  assert.ok(p.json.updatedAt);

  const g1 = await getData({ db, token, secret: SECRET });
  assert.deepEqual(g1.json.data, payload);
});

test('tokensiz ma‘lumotga kirib bo‘lmaydi', async () => {
  const db = await freshDb();
  const r = await getData({ db, token: 'yoq', secret: SECRET });
  assert.equal(r.status, 401);
});

test('admin ro‘yxati faqat admin uchun', async () => {
  const db = await freshDb();
  const admin = await register({ db, body: { email: 'admin@b.com', password: 'Parol12345' }, secret: SECRET });
  const user = await register({ db, body: { email: 'user@b.com', password: 'Parol12345', name: 'Oddiy' }, secret: SECRET });

  const denied = await adminUsers({ db, token: user.json.token, secret: SECRET, adminEmail: 'admin@b.com' });
  assert.equal(denied.status, 403);

  const ok = await adminUsers({ db, token: admin.json.token, secret: SECRET, adminEmail: 'admin@b.com' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.users.length, 2);
  assert.ok(ok.json.users.every(u => !('password_hash' in u)), 'parol hash chiqmaydi');
});

/* -------------------- Xavfsiz sessiya: token versiyasi -------------------- */

test('crypto yordamchilari: randomToken noyob, sha256 barqaror', () => {
  assert.notEqual(randomToken(), randomToken());
  assert.equal(sha256('abc'), sha256('abc'));
  assert.notEqual(sha256('abc'), sha256('abd'));
});

test('hamma joydan chiqish — eski token bekor, yangisi ishlaydi', async () => {
  const db = await freshDb();
  const reg = await register({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  const oldToken = reg.json.token;

  // Eski token hozircha ishlaydi.
  assert.equal((await me({ db, token: oldToken, secret: SECRET })).status, 200);

  const out = await logoutAll({ db, token: oldToken, secret: SECRET });
  assert.equal(out.status, 200);
  assert.ok(out.json.token);

  // Eski token endi bekor, yangisi ishlaydi.
  assert.equal((await me({ db, token: oldToken, secret: SECRET })).status, 401);
  assert.equal((await me({ db, token: out.json.token, secret: SECRET })).status, 200);
});

/* ------------------------------ Telegram ulash --------------------------- */

test('Telegramni ulash: kod → tasdiq → holat → uzish', async () => {
  const db = await freshDb();
  const reg = await register({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  const token = reg.json.token;

  // Boshida ulanmagan.
  const s0 = await telegramStatus({ db, token, secret: SECRET });
  assert.equal(s0.json.linked, false);

  // Dastur kod oladi.
  const c = await telegramLinkCode({ db, token, secret: SECRET });
  assert.equal(c.status, 200);
  assert.match(c.json.code, /^\d{6}$/);

  // Ko'prik kodni chatga bog'laydi.
  const conf = await telegramConfirm({ db, body: { code: c.json.code, chatId: 55512345 } });
  assert.equal(conf.status, 200);
  assert.equal(conf.json.user.email, 'a@b.com');

  // Endi ulangan.
  const s1 = await telegramStatus({ db, token, secret: SECRET });
  assert.equal(s1.json.linked, true);
  assert.deepEqual(s1.json.chats, ['55512345']);

  // Uzish.
  await telegramUnlink({ db, token, secret: SECRET });
  const s2 = await telegramStatus({ db, token, secret: SECRET });
  assert.equal(s2.json.linked, false);
});

test('yaroqsiz yoki ishlatilgan kod rad etiladi', async () => {
  const db = await freshDb();
  const reg = await register({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  const c = await telegramLinkCode({ db, token: reg.json.token, secret: SECRET });

  // Noto'g'ri kod.
  assert.equal((await telegramConfirm({ db, body: { code: '000000', chatId: 1 } })).status, 400);

  // To'g'ri kod bir marta ishlaydi.
  assert.equal((await telegramConfirm({ db, body: { code: c.json.code, chatId: 1 } })).status, 200);
  // Ikkinchi marta — rad.
  assert.equal((await telegramConfirm({ db, body: { code: c.json.code, chatId: 2 } })).status, 400);
});

test('ko‘prik: bog‘langan chat orqali ma‘lumot o‘qiydi/yozadi', async () => {
  const db = await freshDb();
  const reg = await register({ db, body: { email: 'a@b.com', password: 'Parol12345' }, secret: SECRET });
  const token = reg.json.token;
  const c = await telegramLinkCode({ db, token, secret: SECRET });
  await telegramConfirm({ db, body: { code: c.json.code, chatId: 999 } });

  // Ko'prik yozadi.
  const payload = { tasks: [{ id: 't1', title: 'Telegramdan' }] };
  const p = await bridgePutData({ db, body: { chatId: 999, data: payload } });
  assert.equal(p.status, 200);

  // Dastur (akkaunt) o'sha ma'lumotni ko'radi.
  const g = await getData({ db, token, secret: SECRET });
  assert.deepEqual(g.json.data, payload);

  // Ko'prik ham o'qiydi.
  const bg = await bridgeGetData({ db, body: { chatId: 999 } });
  assert.deepEqual(bg.json.data, payload);
});

test('ko‘prik: ulanmagan chat rad etiladi', async () => {
  const db = await freshDb();
  assert.equal((await bridgeGetData({ db, body: { chatId: 777 } })).status, 404);
  assert.equal((await bridgePutData({ db, body: { chatId: 777, data: {} } })).status, 404);
});

test('ro‘yxatdan o‘tishda bo‘sh maydonlar aniq xato beradi', async () => {
  const db = await freshDb();
  assert.equal((await register({ db, body: {}, secret: SECRET })).json.field, 'email');
  assert.equal((await register({ db, body: { email: 'a@b.com' }, secret: SECRET })).json.field, 'password');
  assert.equal((await register({ db, body: { email: 'yomon', password: 'Parol12345' }, secret: SECRET })).json.field, 'email');
});
