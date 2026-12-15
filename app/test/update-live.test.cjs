const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { check } = require('../src/update.cjs');

function serve(handler) {
  return new Promise(resolve => {
    const s = http.createServer(handler);
    s.listen(0, '127.0.0.1', () => resolve({ s, url: `http://127.0.0.1:${s.address().port}/updates/latest.json` }));
  });
}
const feed = (version, extra = {}) => JSON.stringify({
  version,
  url: `https://127.0.0.1/Life-Planner-${version}.pkg`,
  notes: 'Sinov',
  ...extra
});

test('yangi versiya topiladi', async () => {
  const { s, url } = await serve((req, res) => { res.setHeader('content-type', 'application/json'); res.end(feed('1.2.0')); });
  const r = await check({ enabled: true, feedUrl: url }, '1.0.0');
  s.close();
  assert.equal(r.status, 'available');
  assert.equal(r.version, '1.2.0');
  assert.equal(r.currentVersion, '1.0.0');
});

test('bir xil versiyada xabar bermaydi', async () => {
  const { s, url } = await serve((req, res) => res.end(feed('1.0.0')));
  const r = await check({ enabled: true, feedUrl: url }, '1.0.0');
  s.close();
  assert.equal(r.status, 'current');
});

test('serverdagi versiya eskiroq bo‘lsa xabar bermaydi', async () => {
  const { s, url } = await serve((req, res) => res.end(feed('0.9.0')));
  const r = await check({ enabled: true, feedUrl: url }, '1.0.0');
  s.close();
  assert.equal(r.status, 'current');
});

test('ETag ishlaydi — o‘zgarmagan faylni qayta yuklamaydi', async () => {
  let hits = 0, sentIfNoneMatch = null;
  const { s, url } = await serve((req, res) => {
    hits++;
    sentIfNoneMatch = req.headers['if-none-match'] || null;
    if (sentIfNoneMatch === '"v1"') { res.writeHead(304); return res.end(); }
    res.setHeader('etag', '"v1"');
    res.end(feed('1.2.0'));
  });
  const state = {};
  const first = await check({ enabled: true, feedUrl: url }, '1.0.0', state);
  const second = await check({ enabled: true, feedUrl: url }, '1.0.0', state);
  s.close();
  assert.equal(first.status, 'available');
  assert.equal(state.etag, '"v1"');
  assert.equal(second.status, 'unchanged');
  assert.equal(sentIfNoneMatch, '"v1"');
  assert.equal(hits, 2);
});

test('server xatosi ilovani yiqitmaydi', async () => {
  const { s, url } = await serve((req, res) => { res.writeHead(500); res.end('xato'); });
  const r = await check({ enabled: true, feedUrl: url }, '1.0.0');
  s.close();
  assert.equal(r.status, 'error');
  assert.match(r.message, /500/);
});

test('JSON bo‘lmagan javob ilovani yiqitmaydi', async () => {
  const { s, url } = await serve((req, res) => res.end('<html>Vercel 404</html>'));
  const r = await check({ enabled: true, feedUrl: url }, '1.0.0');
  s.close();
  assert.equal(r.status, 'error');
  assert.match(r.message, /JSON/);
});

test('boshqa manzilga ishora qiluvchi havola rad etiladi', async () => {
  const { s, url } = await serve((req, res) =>
    res.end(JSON.stringify({ version: '9.9.9', url: 'https://yomon-sayt.example/virus.pkg' })));
  const r = await check({ enabled: true, feedUrl: url }, '1.0.0');
  s.close();
  assert.equal(r.status, 'error');
  assert.match(r.message, /kutilmagan manzilda/);
});

test('Vercel feed + GitHub yuklab olish havolasi qabul qilinadi', async () => {
  const body = JSON.stringify({
    version: '2.0.0',
    url: 'https://github.com/gafurovabdulloh72-del/Life-planner/releases/download/v2.0.0/app.pkg',
    notes: 'GitHub reliz'
  });
  const { s, url } = await serve((req, res) => { res.setHeader('content-type', 'application/json'); res.end(body); });
  const r = await check({ enabled: true, feedUrl: url, downloadHosts: ['github.com'] }, '1.0.0');
  s.close();
  assert.equal(r.status, 'available');
  assert.equal(r.version, '2.0.0');
  assert.ok(r.url.startsWith('https://github.com/'));
});

test('majburiy yangilanish belgisi o‘tadi', async () => {
  const { s, url } = await serve((req, res) => res.end(feed('2.0.0', { required: true })));
  const r = await check({ enabled: true, feedUrl: url }, '1.0.0');
  s.close();
  assert.equal(r.required, true);
});
