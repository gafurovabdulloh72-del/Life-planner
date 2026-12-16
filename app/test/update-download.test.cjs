const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { download } = require('../src/update.cjs');

const payload = Buffer.from('LIFE-PLANNER-FAKE-PKG-' + 'x'.repeat(5000));
const sha = crypto.createHash('sha256').update(payload).digest('hex');

function serve(handler) {
  return new Promise(resolve => {
    const s = http.createServer(handler);
    s.listen(0, '127.0.0.1', () => resolve({ s, base: `http://127.0.0.1:${s.address().port}` }));
  });
}
function tmpOut() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lp-dl-')), 'out.pkg');
}

test('to‘g‘ri .pkg yuklanadi va sha256 tekshiriladi', async () => {
  const { s, base } = await serve((req, res) => {
    res.setHeader('content-length', String(payload.length));
    res.end(payload);
  });
  const dest = tmpOut();
  let lastP = 0;
  const r = await download(
    { url: base + '/app.pkg', size: payload.length, sha256: sha },
    dest,
    { onProgress: (p) => { lastP = p; } }
  );
  s.close();
  assert.equal(r.sha256, sha);
  assert.equal(r.size, payload.length);
  assert.ok(fs.existsSync(dest), 'fayl yozildi');
  assert.equal(fs.statSync(dest).size, payload.length);
  assert.equal(lastP, 1, 'progress 100% ga yetdi');
  assert.ok(!fs.existsSync(dest + '.part'), '.part tozalandi');
});

test('sha256 mos kelmasa fayl saqlanmaydi', async () => {
  const { s, base } = await serve((req, res) => res.end(payload));
  const dest = tmpOut();
  await assert.rejects(
    () => download({ url: base + '/app.pkg', sha256: 'b'.repeat(64) }, dest),
    /sha256/
  );
  s.close();
  assert.ok(!fs.existsSync(dest), 'buzuq fayl o‘chirildi');
});

test('hajm kutilganidan farq qilsa rad etiladi', async () => {
  const { s, base } = await serve((req, res) => res.end(payload));
  const dest = tmpOut();
  await assert.rejects(
    () => download({ url: base + '/app.pkg', size: payload.length + 999 }, dest),
    /hajm/
  );
  s.close();
});

test('https bo‘lmagan (loopback bo‘lmagan) havola rad etiladi', async () => {
  await assert.rejects(
    () => download({ url: 'http://example.com/app.pkg' }, tmpOut()),
    /https/
  );
});
