const test = require('node:test');
const assert = require('node:assert/strict');
const { compareVersions, parseVersion, validateFeed, check } = require('../src/update.cjs');

test('versiyalarni solishtirish', () => {
  assert.equal(compareVersions('1.1.0', '1.0.0'), 1);
  assert.equal(compareVersions('1.0.0', '1.1.0'), -1);
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('1.0.10', '1.0.9'), 1, '10 > 9 (matn emas, raqam)');
  assert.equal(compareVersions('2.0.0', '1.99.99'), 1);
  assert.equal(compareVersions('1.2.3-beta', '1.2.3'), 0, 'qo‘shimchalar e’tiborga olinmaydi');
  assert.equal(compareVersions('nimadir', '1.0.0'), null);
});

test('parseVersion', () => {
  assert.deepEqual(parseVersion('1.2.3'), [1, 2, 3]);
  assert.equal(parseVersion('1.2'), null);
  assert.equal(parseVersion(''), null);
  assert.equal(parseVersion(null), null);
});

const good = {
  version: '1.1.0',
  url: 'https://life-planner.vercel.app/dl/app.pkg',
  notes: 'Yangiliklar',
  sha256: 'a'.repeat(64)
};

test('to‘g‘ri yangilanish fayli qabul qilinadi', () => {
  const f = validateFeed(good, { allowedHost: 'life-planner.vercel.app' });
  assert.equal(f.version, '1.1.0');
  assert.equal(f.sha256.length, 64);
  assert.equal(f.required, false);
});

test('http havolasi rad etiladi', () => {
  assert.throws(() => validateFeed({ ...good, url: 'http://example.com/a.pkg' }), /https/);
});

test('boshqa manzildagi havola rad etiladi', () => {
  assert.throws(
    () => validateFeed({ ...good, url: 'https://yomon-sayt.com/virus.pkg' }, { allowedHost: 'life-planner.vercel.app' }),
    /kutilmagan manzilda/
  );
});

test('quyi domen ruxsat etiladi', () => {
  const f = validateFeed({ ...good, url: 'https://cdn.life-planner.vercel.app/a.pkg' }, { allowedHost: 'life-planner.vercel.app' });
  assert.ok(f.url.startsWith('https://cdn.'));
});

test('ishonchli ro‘yxatdagi boshqa host (GitHub) qabul qilinadi', () => {
  const f = validateFeed(
    { ...good, url: 'https://github.com/foo/bar/releases/download/v1/app.pkg' },
    { allowedHosts: ['life-planner.vercel.app', 'github.com'] }
  );
  assert.ok(f.url.startsWith('https://github.com/'));
});

test('ro‘yxatda bo‘lmagan host, feed boshqa joyda bo‘lsa ham, rad etiladi', () => {
  assert.throws(
    () => validateFeed(
      { ...good, url: 'https://yovuz.example/app.pkg' },
      { allowedHosts: ['life-planner.vercel.app', 'github.com'] }
    ),
    /kutilmagan manzilda/
  );
});

test('noto‘g‘ri versiya rad etiladi', () => {
  assert.throws(() => validateFeed({ ...good, version: 'eng-yangi' }), /Versiya/);
});

test('buzuq sha256 saqlanmaydi, lekin fayl qabul qilinadi', () => {
  const f = validateFeed({ ...good, sha256: 'qisqa' });
  assert.equal(f.sha256, null);
});

test('izoh uzunligi cheklanadi', () => {
  const f = validateFeed({ ...good, notes: 'x'.repeat(9000) });
  assert.equal(f.notes.length, 2000);
});

test('bo‘sh yoki noto‘g‘ri kirish', () => {
  for (const bad of [null, undefined, 'matn', 42, {}]) {
    assert.throws(() => validateFeed(bad), /noto|Versiya/, JSON.stringify(bad));
  }
});

test('manzil sozlanmagan bo‘lsa tekshirilmaydi', async () => {
  const r = await check({ enabled: true, feedUrl: '' }, '1.0.0');
  assert.equal(r.status, 'off');
});

test('o‘chirilgan bo‘lsa tekshirilmaydi', async () => {
  const r = await check({ enabled: false, feedUrl: 'https://a.example/x.json' }, '1.0.0');
  assert.equal(r.status, 'off');
});

test('yetib bo‘lmaydigan manzil ilovani yiqitmaydi', async () => {
  const r = await check({ enabled: true, feedUrl: 'https://127.0.0.1:9/yo-q.json' }, '1.0.0');
  assert.ok(['offline', 'error'].includes(r.status), 'holat: ' + r.status);
});

test('manzil buzuq bo‘lsa xato qaytadi', async () => {
  const r = await check({ enabled: true, feedUrl: 'bu manzil emas' }, '1.0.0');
  assert.equal(r.status, 'error');
});

test('loadSettings: autoInstall standart yoqilgan, kechikish cheklanadi', () => {
  const os = require('node:os'); const fsx = require('node:fs'); const pth = require('node:path');
  const dir = fsx.mkdtempSync(pth.join(os.tmpdir(), 'lp-cfg-'));
  const { loadSettings } = require('../src/update.cjs');
  // standart
  fsx.writeFileSync(pth.join(dir, 'update.json'), JSON.stringify({ feedUrl: 'https://a.example/x.json' }));
  let s = loadSettings(dir);
  assert.equal(s.autoInstall, true);
  assert.equal(s.autoInstallDelayMs, 10000);
  // o'chirilgan + juda kichik kechikish -> 3000 ga qisiladi
  fsx.writeFileSync(pth.join(dir, 'update.json'), JSON.stringify({ feedUrl: 'https://a.example/x.json', autoInstall: false, autoInstallDelayMs: 100 }));
  s = loadSettings(dir);
  assert.equal(s.autoInstall, false);
  assert.equal(s.autoInstallDelayMs, 3000);
  // juda katta -> 300000 ga qisiladi
  fsx.writeFileSync(pth.join(dir, 'update.json'), JSON.stringify({ feedUrl: 'https://a.example/x.json', autoInstallDelayMs: 9999999 }));
  assert.equal(loadSettings(dir).autoInstallDelayMs, 300000);
});
