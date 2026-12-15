import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
import { confirmLink, getData, makeServerStore, serverEnabled } from '../src/server.js';
import { handleText } from '../src/handle.js';
import { applyAll } from '../src/ops.js';

/** Soxta server — xotiradagi akkauntlar; haqiqiy server web/ da sinaladi. */
function fakeServer() {
  const linked = new Set();   // ulangan chatlar
  const data = {};            // chatId -> db
  const resp = (status, json) => ({ ok: status >= 200 && status < 300, status, json: async () => json });
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url);
    if ((opts.headers || {})['x-bridge-secret'] !== 'bs') return resp(401, { error: 'ruxsat yo‘q' });
    if (u.pathname === '/api/telegram/confirm') {
      const { code, chatId } = JSON.parse(opts.body);
      if (code !== '111222') return resp(400, { error: 'Kod noto‘g‘ri.' });
      linked.add(String(chatId));
      return resp(200, { ok: true, user: { email: 'a@b.com' } });
    }
    if (u.pathname === '/api/telegram/data') {
      if (opts.method === 'GET') {
        const chatId = u.searchParams.get('chatId');
        if (!linked.has(String(chatId))) return resp(404, { error: 'ulanmagan' });
        return resp(200, { data: data[chatId] ?? null, updatedAt: 't' });
      }
      const { chatId, data: d } = JSON.parse(opts.body);
      if (!linked.has(String(chatId))) return resp(404, { error: 'ulanmagan' });
      data[String(chatId)] = d;
      return resp(200, { ok: true });
    }
    return resp(404, { error: 'topilmadi' });
  };
  return { linked, data };
}

function serverCfg() {
  return loadConfig({
    apiBase: 'https://x.test', bridgeSecret: 'bs',
    telegramToken: 'x', geminiKey: 'x', allowedChatIds: ['5']
  });
}

test('serverEnabled apiBase+bridgeSecret bo‘lsa yoqiladi', () => {
  assert.equal(serverEnabled(serverCfg()), true);
  assert.equal(serverEnabled(loadConfig({ telegramToken: 'x', geminiKey: 'x', allowedChatIds: ['5'] })), false);
});

test('confirmLink: noto‘g‘ri kod rad, to‘g‘ri kod ulaydi', async () => {
  fakeServer();
  const cfg = serverCfg();
  await assert.rejects(() => confirmLink(cfg, '000000', 5), /noto/);
  const r = await confirmLink(cfg, '111222', 5);
  assert.equal(r.user.email, 'a@b.com');
});

test('server do‘kon: ulanmaguncha yoza olmaydi, ulangach saqlaydi va bekor qiladi', async () => {
  fakeServer();
  const cfg = serverCfg();
  const store = makeServerStore(cfg, 5);

  // Ulanmagan — commit rad etiladi.
  await assert.rejects(() => store.commit(db => applyAll(db, [{ kind: 'note.add', title: 'x' }])), /ulanmagan/);

  await confirmLink(cfg, '111222', 5);

  // Yozamiz.
  const c = await store.commit(db => applyAll(db, [{ kind: 'note.add', title: 'Telegramdan' }]));
  assert.equal(c.changed, true);
  const db1 = await store.read();
  assert.equal(db1.notes.length, 1);
  assert.equal(db1.notes[0].title, 'Telegramdan');

  // Bekor qilamiz — oldingi (bo'sh) holat tiklanadi.
  await store.undo(c.undoRef);
  const db2 = await store.read();
  assert.equal(db2.notes.length, 0);
});

test('getData ulanmagan chat uchun null', async () => {
  fakeServer();
  assert.equal(await getData(serverCfg(), 999), null);
});

test('/ulash buyrug‘i chatni akkauntga bog‘laydi', async () => {
  fakeServer();
  const cfg = serverCfg();
  const state = { offset: 0, seen: [] };
  const store = makeServerStore(cfg, 5);

  const bad = await handleText(cfg, state, '/ulash 000000', { store, chatId: 5 });
  assert.match(bad.text, /noto|Kod/);

  const ok = await handleText(cfg, state, '/ulash 111222', { store, chatId: 5 });
  assert.match(ok.text, /ulandi/);
  assert.match(ok.text, /a@b\.com/);

  const holat = await handleText(cfg, state, '/holat', { store, chatId: 5 });
  assert.match(holat.text, /serverga ulangan/);
});
