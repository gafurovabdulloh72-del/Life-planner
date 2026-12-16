/**
 * Yangilanishni tekshirish va yuklab olish. Faqat asosiy jarayonda ishlaydi,
 * shuning uchun interfeysning "internetga chiqmaslik" qoidasi
 * (CSP connect-src 'none') buzilmaydi.
 *
 * Yangi versiya chiqsa, ilova .pkg faylini fon rejimida o'zi yuklab oladi va
 * sha256 bilan tekshiradi; keyin bir bosishda o'rnatadi va qayta ishga tushadi.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DEFAULT_INTERVAL_MS = 30_000;

/** "1.2.10" -> [1,2,10]; harfli qo'shimchalar e'tiborga olinmaydi. */
function parseVersion(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v || '').trim());
  return m ? [+m[1], +m[2], +m[3]] : null;
}

/** a > b bo'lsa 1, teng bo'lsa 0, kichik bo'lsa -1; noto'g'ri qiymatda null. */
function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  }
  return 0;
}

/** Vercel'dan kelgan javobni tekshiradi — ishonchsiz manba sifatida qaraladi. */
function validateFeed(raw, opts = {}) {
  const allowedHosts = (opts.allowedHosts && opts.allowedHosts.length)
    ? opts.allowedHosts
    : (opts.allowedHost ? [opts.allowedHost] : []);
  if (!raw || typeof raw !== 'object') throw new Error('Yangilanish fayli noto‘g‘ri.');
  const version = String(raw.version || '').trim();
  if (!parseVersion(version)) throw new Error('Versiya raqami noto‘g‘ri.');

  const url = String(raw.url || '').trim();
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('Yuklab olish havolasi noto‘g‘ri.'); }
  if (parsed.protocol !== 'https:') throw new Error('Havola https bo‘lishi shart.');
  if (allowedHosts.length) {
    const h = parsed.hostname;
    const ok = allowedHosts.some(a => h === a || h.endsWith('.' + a));
    if (!ok) throw new Error(`Havola kutilmagan manzilda: ${h}`);
  }
  return {
    version,
    url: parsed.href,
    notes: String(raw.notes || '').slice(0, 2000),
    publishedAt: String(raw.publishedAt || ''),
    size: Number.isFinite(+raw.size) ? +raw.size : null,
    sha256: /^[a-f0-9]{64}$/i.test(String(raw.sha256 || '')) ? String(raw.sha256) : null,
    required: raw.required === true
  };
}

function loadSettings(appRoot) {
  const file = path.join(appRoot, 'update.json');
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  return {
    feedUrl: process.env.LIFE_DESK_UPDATE_URL || cfg.feedUrl || '',
    intervalMs: Math.max(10_000, +cfg.intervalMs || DEFAULT_INTERVAL_MS),
    enabled: cfg.enabled !== false,
    // Yangi versiya chiqsa .pkg ni fon rejimida avtomatik yuklab olish (standart: ha).
    autoDownload: cfg.autoDownload !== false,
    // Yuklab olingach dasturni O'ZI o'rnatsin (standart: ha) — foydalanuvchi tugma bosmaydi.
    autoInstall: cfg.autoInstall !== false,
    // O'rnatishdan oldingi "Keyinroq" sanog'i (ms). 3s..5daq orasida; standart 10s.
    autoInstallDelayMs: Math.min(300_000, Math.max(3_000, +cfg.autoInstallDelayMs || 10_000)),
    // Feed boshqa hostda (Vercel) bo'lsa ham .pkg GitHub'da turadi.
    // Yuklab olish havolasi faqat shu hostlardan biriga ishora qilishi mumkin.
    downloadHosts: (Array.isArray(cfg.downloadHosts) && cfg.downloadHosts.length)
      ? cfg.downloadHosts.map(String)
      : ['github.com', 'objects.githubusercontent.com']
  };
}

/**
 * Yangilanish bormi? Bor bo'lsa ma'lumotini, yo'q bo'lsa null qaytaradi.
 * Tarmoq xatosi — xato emas, shunchaki "hozircha noma'lum".
 */
async function check(settings, currentVersion, state = {}) {
  if (!settings.enabled || !settings.feedUrl) return { status: 'off' };
  let host;
  try { host = new URL(settings.feedUrl).hostname; }
  catch { return { status: 'error', message: 'Yangilanish manzili noto‘g‘ri.' }; }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  let res;
  try {
    res = await fetch(settings.feedUrl, {
      signal: ctrl.signal,
      headers: {
        'accept': 'application/json',
        // Fayl o'zgarmagan bo'lsa server 304 qaytaradi — 30 soniyalik tekshiruv arzon bo'ladi.
        ...(state.etag ? { 'if-none-match': state.etag } : {})
      },
      redirect: 'follow'
    });
  } catch (e) {
    return { status: 'offline', message: e.name === 'AbortError' ? 'Javob kelmadi.' : e.message };
  } finally { clearTimeout(timer); }

  if (res.status === 304) return { status: 'unchanged' };
  if (!res.ok) return { status: 'error', message: `Server ${res.status}` };

  state.etag = res.headers.get('etag') || '';
  let raw;
  try { raw = await res.json(); }
  catch { return { status: 'error', message: 'Javob JSON emas.' }; }

  let feed;
  try { feed = validateFeed(raw, { allowedHosts: [host, ...(settings.downloadHosts || [])] }); }
  catch (e) { return { status: 'error', message: e.message }; }

  const cmp = compareVersions(feed.version, currentVersion);
  if (cmp === null) return { status: 'error', message: 'Versiyalarni solishtirib bo‘lmadi.' };
  if (cmp <= 0) return { status: 'current', version: feed.version };
  return { status: 'available', ...feed, currentVersion };
}

/**
 * Yangilanish .pkg faylini yuklab oladi, sha256 va hajmini tekshiradi.
 * feed — check() qaytargan, allaqachon tasdiqlangan obyekt (url https, host ruxsatli).
 * destPath — tayyor fayl qayerga yoziladi. onProgress(0..1, olingan, jami) chaqiriladi.
 * Muvaffaqiyatda { path, sha256, size }; aks holda xato otiladi va yarim fayl o'chiriladi.
 */
async function download(feed, destPath, { onProgress, signal } = {}) {
  if (!feed || !feed.url) throw new Error('Yuklab olish havolasi yo‘q.');
  const u = new URL(feed.url);
  const loopback = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && loopback)) {
    throw new Error('Havola https bo‘lishi shart.');
  }

  const res = await fetch(feed.url, { redirect: 'follow', signal });
  if (!res.ok || !res.body) throw new Error(`Yuklab bo‘lmadi (server ${res.status}).`);

  const total = (Number.isFinite(feed.size) && feed.size > 0)
    ? feed.size
    : (Number(res.headers.get('content-length')) || 0);

  const tmp = destPath + '.part';
  try { fs.unlinkSync(tmp); } catch {}
  const out = fs.createWriteStream(tmp, { mode: 0o600 });
  const hash = crypto.createHash('sha256');
  let received = 0;

  const reader = res.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const buf = Buffer.from(value);
      received += buf.length;
      hash.update(buf);
      if (!out.write(buf)) await new Promise((r) => out.once('drain', r));
      if (onProgress && total) {
        try { onProgress(Math.min(1, received / total), received, total); } catch {}
      }
    }
  } finally {
    out.end();
  }
  await new Promise((resolve, reject) => {
    out.on('finish', resolve);
    out.on('error', reject);
  });

  const fail = (msg) => { try { fs.unlinkSync(tmp); } catch {} throw new Error(msg); };
  if (total && received !== total) fail('Yuklangan hajm kutilganidan farq qiladi.');
  const digest = hash.digest('hex');
  if (feed.sha256 && digest.toLowerCase() !== String(feed.sha256).toLowerCase()) {
    fail('Fayl butunligi tekshiruvidan o‘tmadi (sha256 mos emas).');
  }
  try { fs.unlinkSync(destPath); } catch {}
  fs.renameSync(tmp, destPath);
  return { path: destPath, sha256: digest, size: received };
}

module.exports = { check, compareVersions, parseVersion, validateFeed, loadSettings, download, DEFAULT_INTERVAL_MS };
