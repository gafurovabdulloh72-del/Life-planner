const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const account = require('../src/account.cjs');

function tmpFile() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lp-acc-')), 'account.json');
}

test('token saqlash / o‘qish / o‘chirish', () => {
  const f = tmpFile();
  assert.equal(account.readAccount(f), null);
  account.saveAccount(f, { token: 'abc', user: { email: 'a@b.com' } });
  const a = account.readAccount(f);
  assert.equal(a.token, 'abc');
  assert.equal(a.user.email, 'a@b.com');
  assert.equal((fs.statSync(f).mode & 0o777), 0o600, 'faqat ega o‘qiydi');
  account.clearAccount(f);
  assert.equal(account.readAccount(f), null);
});

test('tokensiz fayl null qaytaradi', () => {
  const f = tmpFile();
  fs.writeFileSync(f, JSON.stringify({ user: { email: 'x' } }));
  assert.equal(account.readAccount(f), null, 'token yo‘q — kirmagan');
});

// Kichik mock server: yo'lga qarab javob beradi.
function serve(routes) {
  return new Promise(resolve => {
    const s = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
      const key = req.method + ' ' + req.url;
      const r = routes[key] || { status: 404, json: { error: 'yo‘q' } };
      res.statusCode = typeof r.status === 'function' ? r.status(body) : r.status;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(typeof r.json === 'function' ? r.json(body) : r.json));
    });
    s.listen(0, '127.0.0.1', () => resolve({ s, base: `http://127.0.0.1:${s.address().port}` }));
  });
}

test('login muvaffaqiyatli — token qaytadi', async () => {
  const { s, base } = await serve({
    'POST /api/login': { status: 200, json: { token: 'tok1', user: { email: 'a@b.com', name: 'Abdulloh' } } }
  });
  const r = await account.login(base, { email: 'a@b.com', password: 'Parol12345' });
  s.close();
  assert.equal(r.ok, true);
  assert.equal(r.json.token, 'tok1');
  assert.equal(r.json.user.name, 'Abdulloh');
});

test('login xato — 401 va xabar', async () => {
  const { s, base } = await serve({
    'POST /api/login': { status: 401, json: { error: 'Email yoki parol noto‘g‘ri.' } }
  });
  const r = await account.login(base, { email: 'a@b.com', password: 'xato' });
  s.close();
  assert.equal(r.ok, false);
  assert.equal(r.status, 401);
  assert.match(r.json.error, /noto/);
});

test('register yuboradi va tokenni oladi', async () => {
  const { s, base } = await serve({
    'POST /api/register': { status: 201, json: (b) => ({ token: 'tok2', user: { email: b.email, name: b.name } }) }
  });
  const r = await account.register(base, { email: 'yangi@b.com', password: 'Parol12345', name: 'Yangi' });
  s.close();
  assert.equal(r.ok, true);
  assert.equal(r.json.user.email, 'yangi@b.com');
});

test('ma‘lumot push/pull', async () => {
  let stored = null;
  const { s, base } = await serve({
    'PUT /api/data': { status: 200, json: (b) => { stored = b.data; return { ok: true, updatedAt: 't' }; } },
    'GET /api/data': { status: 200, json: () => ({ data: stored, updatedAt: 't' }) }
  });
  const put = await account.pushData(base, 'tok', { tasks: [1, 2] });
  const got = await account.pullData(base, 'tok');
  s.close();
  assert.equal(put.ok, true);
  assert.deepEqual(got.json.data, { tasks: [1, 2] });
});

test('server ishlamasa — tarmoq xatosi, yiqilmaydi', async () => {
  const r = await account.login('http://127.0.0.1:1', { email: 'a@b.com', password: 'x' });
  assert.equal(r.ok, false);
  assert.equal(r.networkError, true);
});

test('apiBase bo‘sh bo‘lsa aniq xato', async () => {
  const r = await account.login('', { email: 'a@b.com', password: 'x' });
  assert.equal(r.ok, false);
  assert.match(r.json.error, /manzil/);
});
