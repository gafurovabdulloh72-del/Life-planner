const { app, BrowserWindow, ipcMain, dialog, Menu, shell, Notification } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const Core = require('./ui/core.js');
const account = require('./account.cjs');
const sync = require('./sync.cjs');

app.setName('Life Planner');

const { migrate } = require('./migrate.cjs');
const migrated = migrate(app.getPath('appData'));
if (migrated.reason === 'error') console.error('Eski ma\u2019lumotni ko\u2018chirib bo\u2018lmadi:', migrated.error);
app.setPath('userData', path.join(app.getPath('appData'), 'Life Planner'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {

let win;
let root, file, backupDir;
let broken = false;
// --- Akkaunt (serverga kirish) --------------------------------------------
let apiBase = '';
let accountFile = '';
let session = null; // { token, user } yoki null — kirgan bo'lsa to'ladi
const loggedIn = () => !!(session && session.token);
let lastBackup = '';
let writeChain = Promise.resolve();

// --- Sinxronizatsiya holati ----------------------------------------------
let syncMetaFile = '';
let syncChain = Promise.resolve();
let pushTimer = null;
let pollTimer = null;
let syncStatus = { state: 'idle', lastSyncAt: null, error: null };

// --- Ko'prik bilan birgalikda ishlash -------------------------------------
// Telegram ko'prigi ham shu faylga yozadi. Ikkalasi bir vaqtda yozmasligi uchun
// bitta lock fayli ishlatiladi, ilova esa fayl tashqaridan o'zgarsa qayta o'qiydi.
const LOCK_STALE_MS = 30_000;
let selfWriteAt = 0;
let watcher = null;
let watchTimer = null;

function lockPath() { return file + '.lock'; }

function acquireLock(waitMs = 5000) {
  const lp = lockPath();
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      const fd = fs.openSync(lp, 'wx', 0o600);
      fs.writeFileSync(fd, JSON.stringify({ owner: 'app', pid: process.pid, at: Date.now() }));
      fs.closeSync(fd);
      return () => { try { fs.unlinkSync(lp); } catch {} };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let stale = false;
      try { stale = Date.now() - fs.statSync(lp).mtimeMs > LOCK_STALE_MS; } catch { stale = true; }
      if (stale) { try { fs.unlinkSync(lp); } catch {} continue; }
      if (Date.now() > deadline) throw Error('Ma’lumot fayli band. Bir lahzadan so‘ng qayta urinib ko‘ring.');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 120);
    }
  }
}

function startWatching() {
  stopWatching();
  try {
    watcher = fs.watch(path.dirname(file), (event, name) => {
      if (name && name !== path.basename(file)) return;
      // O'zimiz yozgan o'zgarishni hisobga olmaymiz.
      if (Date.now() - selfWriteAt < 1500) return;
      clearTimeout(watchTimer);
      watchTimer = setTimeout(() => {
        if (!win || win.isDestroyed()) return;
        win.webContents.send('data:external-change');
      }, 400);
    });
  } catch { watcher = null; }
}

function stopWatching() {
  if (watcher) { try { watcher.close(); } catch {} watcher = null; }
  clearTimeout(watchTimer);
}

// --- O'qish / yozish -------------------------------------------------------
const validate = (d) => {
  if (JSON.stringify(d).length > 30 * 1024 * 1024) throw Error('Fayl 30 MB dan katta.');
  return Core.validate(d);
};

function read() {
  if (!fs.existsSync(file)) return Core.blank();
  try {
    return validate(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (e) {
    broken = true;
    throw Error('Saqlangan faylni o‘qib bo‘lmadi. Zaxiradan tiklang. ' + e.message);
  }
}

function atomicWrite(d, restore = false) {
  validate(d);
  if (broken && !restore) throw Error('Avval zaxiradan tiklang.');
  const release = acquireLock();
  try {
    if (fs.existsSync(file)) {
      const hour = new Date().toISOString().slice(0, 13);
      if (hour !== lastBackup || restore) {
        fs.copyFileSync(file, path.join(backupDir, 'life-planner-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'));
        lastBackup = hour;
        const files = fs.readdirSync(backupDir).filter(n => n.endsWith('.json')).sort();
        for (const n of files.slice(0, -60)) fs.unlinkSync(path.join(backupDir, n));
      }
    }
    const tmp = file + '.tmp';
    let fd;
    try {
      fd = fs.openSync(tmp, 'w', 0o600);
      fs.writeFileSync(fd, JSON.stringify(d, null, 2));
      fs.fsyncSync(fd);
    } finally { if (fd !== undefined) fs.closeSync(fd); }
    selfWriteAt = Date.now();
    fs.renameSync(tmp, file);
  } finally { release(); }
  broken = false;
  return { ok: true };
}

const safe = (fn) => async (e, ...args) => {
  if (e.sender !== win?.webContents) throw Error('Ruxsat yo‘q');
  return fn(...args);
};

// --- Sinxronizatsiya -------------------------------------------------------
// Tarmoqqa faqat shu yer chiqadi. Qurilma mahalliy fayl bilan ishlaydi,
// bu yer esa uni server nusxasi bilan solishtirib yangisini tanlaydi.
function emitSync() {
  if (win && !win.isDestroyed()) win.webContents.send('sync:status', syncStatus);
}
function setSync(state, error) {
  syncStatus = { state, lastSyncAt: state === 'ok' ? Date.now() : syncStatus.lastSyncAt, error: error || null };
  emitSync();
}

async function runSync() {
  if (!loggedIn() || !apiBase) return;
  let localData;
  try { localData = read(); } catch { return; } // fayl buzilgan — sinxron qilmaymiz
  setSync('syncing');
  const pull = await account.pullData(apiBase, session.token);
  if (!pull.ok) {
    if (pull.status === 401) { throw Error('Sessiya muddati tugagan. Qayta kiring.'); }
    throw Error(pull.json?.error || 'Serverga ulanib bo‘lmadi.');
  }
  const meta = sync.readMeta(syncMetaFile);
  const server = { data: pull.json?.data ?? null, updatedAt: pull.json?.updatedAt ?? null };
  let dec = sync.reconcile({ localData, baseHash: meta.baseHash || null, server });

  // Server ma'lumotini mahalliy faylga yozishdan oldin (adopt/merge) yozuv
  // navbatini kutamiz va faylni QAYTA o'qiymiz: pull davomida foydalanuvchi
  // o'zgartirgan bo'lishi mumkin (yo'qolgan-yangilanish oynasi). Agar mahalliy
  // o'zgargan bo'lsa — qarorni qayta hisoblaymiz (endi birlashtiriladi).
  if (dec.action === 'adopt' || dec.action === 'merge') {
    await writeChain;
    let fresh;
    try { fresh = read(); } catch { return; } // fayl buzilgan — keyingi siklda
    if (sync.hashData(fresh) !== dec.localHash) {
      localData = fresh;
      dec = sync.reconcile({ localData, baseHash: meta.baseHash || null, server });
    }
  }

  if (dec.action === 'adopt') {
    atomicWrite(server.data); // yozishdan oldin mahalliy zaxira oladi
    sync.writeMeta(syncMetaFile, { baseHash: dec.serverHash, baseUpdatedAt: server.updatedAt, lastSyncAt: Date.now() });
    if (win && !win.isDestroyed()) win.webContents.send('data:external-change');
  } else if (dec.action === 'merge') {
    // Birlashtirilган ma'lumot: mahalliyga yozamiz VA serverga yuboramiz,
    // ikkala tomon ham bir xil holatga keladi.
    atomicWrite(dec.data); // yozishdan oldin mahalliy zaxira oladi
    const put = await account.pushData(apiBase, session.token, dec.data);
    if (!put.ok) throw Error(put.json?.error || 'Ma’lumotni yuborib bo‘lmadi.');
    sync.writeMeta(syncMetaFile, { baseHash: dec.dataHash, baseUpdatedAt: put.json?.updatedAt || null, lastSyncAt: Date.now() });
    if (win && !win.isDestroyed()) win.webContents.send('data:external-change');
  } else if (dec.action === 'push') {
    const put = await account.pushData(apiBase, session.token, localData);
    if (!put.ok) throw Error(put.json?.error || 'Ma’lumotni yuborib bo‘lmadi.');
    sync.writeMeta(syncMetaFile, { baseHash: dec.localHash, baseUpdatedAt: put.json?.updatedAt || null, lastSyncAt: Date.now() });
  } else {
    sync.writeMeta(syncMetaFile, { baseHash: dec.localHash, baseUpdatedAt: server.updatedAt, lastSyncAt: Date.now() });
  }
  setSync('ok');
}

function doSync() {
  syncChain = syncChain.then(runSync).catch((e) => setSync('error', e.message));
  return syncChain;
}
function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(doSync, 2500);
}
function startSync() {
  if (!loggedIn()) return;
  clearInterval(pollTimer);
  pollTimer = setInterval(doSync, 60_000);
  doSync();
}
function stopSync() {
  clearTimeout(pushTimer); pushTimer = null;
  clearInterval(pollTimer); pollTimer = null;
  syncStatus = { state: 'idle', lastSyncAt: syncStatus.lastSyncAt, error: null };
}

app.whenReady().then(() => {
  root = app.getPath('userData');
  backupDir = path.join(root, 'Backups');
  fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  file = path.join(root, 'life-planner.json');

  // Ovoz bilan boshqarish uchun mikrofonga ruxsat (faqat media; qolgani rad etiladi).
  try {
    const { session: elSession } = require('electron');
    const ds = elSession.defaultSession;
    ds.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'media'));
    if (ds.setPermissionCheckHandler) ds.setPermissionCheckHandler((wc, permission) => permission === 'media');
  } catch {}

  // --- Akkaunt holati ------------------------------------------------------
  apiBase = account.loadApiBase(__dirname);
  accountFile = path.join(root, 'account.json');
  syncMetaFile = path.join(root, 'sync.json');
  session = account.readAccount(accountFile);

  ipcMain.handle('auth:status', safe(() => ({ loggedIn: loggedIn(), user: session?.user || null })));

  ipcMain.handle('auth:login', safe(async (creds) => {
    const r = await account.login(apiBase, creds || {});
    if (r.ok && r.json?.token) {
      session = { token: r.json.token, user: r.json.user || null };
      account.saveAccount(accountFile, session);
      return { ok: true, user: session.user };
    }
    return { ok: false, error: r.json?.error || 'Kirib bo‘lmadi.' };
  }));

  ipcMain.handle('auth:register', safe(async (creds) => {
    const r = await account.register(apiBase, creds || {});
    if (r.ok && r.json?.token) {
      session = { token: r.json.token, user: r.json.user || null };
      account.saveAccount(accountFile, session);
      return { ok: true, user: session.user };
    }
    return { ok: false, error: r.json?.error || 'Ro‘yxatdan o‘tib bo‘lmadi.' };
  }));

  // Kirish muvaffaqiyatli bo'lgach interfeys oynani ilovaga o'tkazadi.
  ipcMain.handle('auth:enter', safe(() => { if (loggedIn() && win) win.loadFile(path.join(__dirname,'ui/index.html')); return true; }));

  ipcMain.handle('auth:logout', safe(() => {
    session = null;
    stopSync();
    stopWatching();
    account.clearAccount(accountFile);
    try { fs.unlinkSync(syncMetaFile); } catch {}
    // Mahalliy faylni tozalaymiz: sinxron metasiz qolgan eski ma'lumot keyingi
    // kirishda (ayniqsa boshqa akkaunt bilan) serverdagi yangi ma'lumotni
    // bosib ketmasin. Avval zaxira olinadi — hech narsa yo'qolmaydi.
    try { atomicWrite(Core.blank(), true); } catch {}
    if (win) win.loadFile(path.join(__dirname,'ui/login.html'));
    return true;
  }));

  ipcMain.handle('sync:status', safe(() => syncStatus));
  ipcMain.handle('sync:now', safe(() => { doSync(); return true; }));

  // Telegram bot — foydalanuvchining shaxsiy boti (token + webhook serverda).
  ipcMain.handle('telegram:status', safe(async () => {
    if (!loggedIn() || !apiBase) return { connected: false };
    const r = await account.api(apiBase, '/api/telegram/bot-status', { method: 'GET', token: session.token });
    return r.json || { connected: false };
  }));
  ipcMain.handle('telegram:connect', safe(async (botToken) => {
    if (!loggedIn() || !apiBase) return { error: 'Avval hisobingizga kiring.' };
    const r = await account.api(apiBase, '/api/telegram/connect', { method: 'POST', token: session.token, body: { botToken: String(botToken || '') } });
    return r.json || { error: 'Ulanib bo‘lmadi.' };
  }));
  ipcMain.handle('telegram:disconnect', safe(async () => {
    if (!loggedIn() || !apiBase) return { ok: false };
    const r = await account.api(apiBase, '/api/telegram/disconnect', { method: 'POST', token: session.token });
    return r.json || { ok: true };
  }));
  ipcMain.handle('telegram:set-ai', safe(async (apiKey, model, provider) => {
    if (!loggedIn() || !apiBase) return { error: 'Avval hisobingizga kiring.' };
    const r = await account.api(apiBase, '/api/telegram/ai', { method: 'POST', token: session.token, body: { apiKey: String(apiKey || ''), model: String(model || ''), provider: String(provider || '') } });
    return r.json || { error: 'Saqlanmadi.' };
  }));

  // Ilova ichidagi suzuvchi AI yordamchi — saqlangan AI kaliti bilan javob/amal.
  ipcMain.handle('assistant:chat', safe(async (payload) => {
    if (!loggedIn() || !apiBase) return { ok: false, needsLogin: true, reply: 'AI yordamchidan foydalanish uchun avval hisobingizga kiring.' };
    const p = payload && typeof payload === 'object' ? payload : {};
    const r = await account.api(apiBase, '/api/assistant', { method: 'POST', token: session.token, body: {
      message: String(p.message || ''),
      mode: String(p.mode || ''),
      section: String(p.section || 'today'),
      sectionTitle: String(p.sectionTitle || ''),
      context: String(p.context || ''),
      history: Array.isArray(p.history) ? p.history.slice(-6) : [],
      audio: (p.audio && typeof p.audio === 'object' && p.audio.data)
        ? { data: String(p.audio.data).slice(0, 6_000_000), mime: String(p.audio.mime || 'audio/webm') }
        : undefined
    } });
    if (r.networkError) return { ok: false, reply: 'Serverga ulanib bo‘lmadi. Internetni tekshiring.' };
    return r.json || { ok: false, reply: 'Javob olinmadi.' };
  }));

  ipcMain.handle('db:load', safe(() => {
    try { return { data: read() }; } catch (e) { return { error: e.message }; }
  }));
  ipcMain.handle('db:save', safe((data) => {
    const task = writeChain.then(() => atomicWrite(data));
    writeChain = task.catch(() => {});
    task.then(() => schedulePush()).catch(() => {});
    return task;
  }));
  ipcMain.handle('backup:export', safe(async (data) => {
    validate(data);
    const result = await dialog.showSaveDialog(win, {
      title: 'Zaxira nusxasini saqlash',
      defaultPath: 'Life-Planner-' + Core.day() + '.json',
      filters: [{ name: 'Life Planner backup', extensions: ['json'] }]
    });
    if (result.canceled) return false;
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), { mode: 0o600 });
    return true;
  }));
  ipcMain.handle('backup:import', safe(async () => {
    const result = await dialog.showOpenDialog(win, {
      title: 'Zaxira nusxasini tanlash',
      properties: ['openFile'],
      filters: [{ name: 'Life Planner backup', extensions: ['json'] }]
    });
    if (result.canceled) return null;
    const p = result.filePaths[0];
    if (fs.statSync(p).size > 30 * 1024 * 1024) throw Error('Fayl juda katta.');
    return validate(JSON.parse(fs.readFileSync(p, 'utf8')));
  }));
  ipcMain.handle('backup:restore', safe(async (data) => {
    await writeChain;
    return atomicWrite(data, true);
  }));
  ipcMain.handle('backup:folder', safe(() => shell.openPath(backupDir)));
  ipcMain.handle('notify', safe((title, body) => {
    if (Notification.isSupported()) {
      new Notification({ title: String(title).slice(0, 100), body: String(body).slice(0, 300) }).show();
    }
    return true;
  }));
  ipcMain.handle('window:fullscreen', safe(() => win.setFullScreen(!win.isFullScreen())));

  // Telegram ko'prigi yozib qoldiradigan fayllar (ma'lumot faylidan alohida).
  const readSide = (name, fallback) => {
    try {
      const p = path.join(root, name);
      if (!fs.existsSync(p)) return fallback;
      if (fs.statSync(p).size > 2 * 1024 * 1024) return fallback;
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch { return fallback; }
  };
  ipcMain.handle('bridge:status', safe(() => readSide('bridge-status.json', null)));
  ipcMain.handle('bridge:activity', safe(() => readSide('bridge-activity.json', [])));

  // --- Yangilanishni kuzatish va o'rnatish ---------------------------------
  // Tarmoqqa faqat shu yer chiqadi (interfeys hamon oflayn, CSP connect-src 'none').
  // Yangi versiya chiqsa, .pkg fon rejimida avtomatik yuklab olinadi va sha256
  // bilan tekshiriladi; keyin foydalanuvchi bir bosib o'rnatadi. Imzolanmagan
  // ilova /Applications ga yozishi uchun macOS bir marta admin parol so'raydi.
  const updater = require('./update.cjs');
  const updateSettings = updater.loadSettings(__dirname);
  const updateState = {};
  const updatesDir = path.join(root, 'Updates');
  try { fs.mkdirSync(updatesDir, { recursive: true, mode: 0o700 }); } catch {}

  let lastUpdate = null;        // check() ning oxirgi "available" natijasi
  let downloaded = null;        // { version, path } — tayyor, tekshirilgan .pkg
  let dlAbort = null;           // davom etayotgan yuklashni to'xtatish uchun
  let installing = false;
  let autoInstallTimer = null;  // yuklab olingach o'zi o'rnatishdan oldingi sanoq
  const canSelfInstall = process.platform === 'darwin';
  // phase: idle | downloading | ready | installing | error
  let phase = { phase: 'idle' };

  const setPhase = (p, extra = {}) => {
    phase = { phase: p, ...extra };
    if (win && !win.isDestroyed()) win.webContents.send('update:phase', phase);
  };

  const cleanupUpdatesDir = (keep) => {
    try {
      for (const f of fs.readdirSync(updatesDir)) {
        if (keep && f === path.basename(keep)) continue;
        if (f.endsWith('.pkg') || f.endsWith('.part')) {
          try { fs.unlinkSync(path.join(updatesDir, f)); } catch {}
        }
      }
    } catch {}
  };

  const clearAutoInstall = () => { if (autoInstallTimer) { clearTimeout(autoInstallTimer); autoInstallTimer = null; } };

  // Yuklab olingach "tayyor" holatiga o'tish. autoInstall yoqilgan bo'lsa qisqa
  // sanoqdan so'ng dastur O'ZINI o'rnatadi (2-variant); phase'da autoInstallAt
  // yuboriladi — interfeys sanoqni ko'rsatadi va "Keyinroq" bilan to'xtatiladi.
  const goReady = (version) => {
    clearAutoInstall();
    if (canSelfInstall && updateSettings.autoInstall) {
      const at = Date.now() + updateSettings.autoInstallDelayMs;
      setPhase('ready', { version, autoInstallAt: at });
      autoInstallTimer = setTimeout(() => { autoInstallTimer = null; installNow().catch(() => {}); }, updateSettings.autoInstallDelayMs);
    } else {
      setPhase('ready', { version });
    }
  };

  // "Keyinroq": o'z-o'zidan o'rnatishni bekor qiladi, qo'lda tugma qoladi.
  const cancelAutoInstall = () => {
    clearAutoInstall();
    if (downloaded) setPhase('ready', { version: downloaded.version });
    return { ok: true };
  };

  async function startDownload() {
    if (!canSelfInstall) throw Error('Avtomatik o‘rnatish faqat macOS (Apple Silicon) uchun.');
    if (!lastUpdate || lastUpdate.status !== 'available') throw Error('Yangilanish topilmadi.');
    const feed = lastUpdate;
    if (downloaded && downloaded.version === feed.version && fs.existsSync(downloaded.path)) {
      goReady(feed.version);
      return { ready: true, version: feed.version };
    }
    if (phase.phase === 'downloading') return { downloading: true };

    const dest = path.join(updatesDir, `Life-Planner-${feed.version}.pkg`);
    cleanupUpdatesDir();
    dlAbort = new AbortController();
    setPhase('downloading', { version: feed.version, progress: 0 });
    try {
      let lastEmit = 0;
      const r = await updater.download(feed, dest, {
        signal: dlAbort.signal,
        onProgress: (p, received, total) => {
          const now = Date.now();
          if (now - lastEmit > 300 || p >= 1) { lastEmit = now; setPhase('downloading', { version: feed.version, progress: p, received: received || 0, total: total || 0 }); }
        }
      });
      downloaded = { version: feed.version, path: r.path };
      cleanupUpdatesDir(r.path);
      goReady(feed.version);
      if (Notification.isSupported()) {
        new Notification({
          title: `Life Planner ${feed.version} tayyor`,
          body: (canSelfInstall && updateSettings.autoInstall)
            ? 'Yangilanish o‘zi o‘rnatiladi — to‘xtatish uchun ilovani oching.'
            : 'O‘rnatish uchun ilovadagi tugmani bosing.'
        }).show();
      }
      return { ready: true, version: feed.version };
    } catch (e) {
      downloaded = null;
      const msg = e.name === 'AbortError' ? 'Yuklash to‘xtatildi.' : e.message;
      setPhase('error', { version: feed.version, message: msg });
      throw Error(msg);
    } finally {
      dlAbort = null;
    }
  }

  // AppleScript satri uchun matnni xavfsiz o'rash.
  const osaStr = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';

  async function installNow() {
    if (!canSelfInstall) throw Error('Avtomatik o‘rnatish faqat macOS uchun.');
    if (!downloaded || !fs.existsSync(downloaded.path)) throw Error('Avval yangilanishni yuklab oling.');
    if (installing) return { installing: true };
    clearAutoInstall();
    installing = true;
    setPhase('installing', { version: downloaded.version });
    const pkg = downloaded.path;
    // installer ni root huquqi bilan ishga tushiramiz — bitta tizim parol oynasi
    // chiqadi, o'rnatuvchi sehrgari (wizard) bosqichlarisiz o'rnatadi.
    const script =
      'do shell script "/usr/sbin/installer -pkg " & quoted form of ' + osaStr(pkg) +
      ' & " -target /" with prompt ' + osaStr('Life Planner yangilanishini o‘rnatish') +
      ' with administrator privileges';
    try {
      await new Promise((resolve, reject) => {
        execFile('/usr/bin/osascript', ['-e', script], { timeout: 180000 }, (err, _out, stderr) => {
          if (err) {
            if (/User canceled|-128/.test(String(stderr) + String(err.message))) {
              return reject(Object.assign(Error('Bekor qilindi.'), { canceled: true }));
            }
            return reject(Error((String(stderr).trim() || err.message || 'O‘rnatib bo‘lmadi.').slice(0, 300)));
          }
          resolve();
        });
      });
    } catch (e) {
      installing = false;
      setPhase(e.canceled ? 'ready' : 'error', { version: downloaded.version, message: e.canceled ? undefined : e.message });
      throw e;
    }
    // Muvaffaqiyat: yangi nusxani ishga tushirib, joriy jarayonni yopamiz.
    try { fs.unlinkSync(pkg); } catch {}
    app.relaunch();
    app.exit(0);
    return { ok: true };
  }

  const runUpdateCheck = async () => {
    try {
      const r = await updater.check(updateSettings, app.getVersion(), updateState);
      if (r.status === 'available') {
        const isNew = !lastUpdate || lastUpdate.version !== r.version;
        lastUpdate = r;
        if (win && !win.isDestroyed()) win.webContents.send('update:available', r);
        if (isNew) {
          if (downloaded && downloaded.version !== r.version) downloaded = null;
          if (Notification.isSupported()) {
            new Notification({
              title: `Life Planner ${r.version} chiqdi`,
              body: (canSelfInstall && updateSettings.autoDownload)
                ? 'Yangilanish fon rejimida yuklab olinmoqda…'
                : (r.notes ? String(r.notes).slice(0, 180) : 'Yangilash uchun ilovani oching.')
            }).show();
          }
          if (canSelfInstall && updateSettings.autoDownload && !installing
              && !(downloaded && downloaded.version === r.version) && phase.phase !== 'downloading') {
            startDownload().catch(() => {});
          }
        }
      } else if (r.status === 'current') {
        lastUpdate = null;
      }
      return r;
    } catch (e) {
      return { status: 'error', message: e.message };
    }
  };

  ipcMain.handle('update:check', safe(() => runUpdateCheck()));
  ipcMain.handle('update:state', safe(() => lastUpdate));
  ipcMain.handle('update:phase', safe(() => phase));
  ipcMain.handle('update:download', safe(() => startDownload()));
  ipcMain.handle('update:install', safe(() => installNow()));
  ipcMain.handle('update:cancel-auto', safe(() => cancelAutoInstall()));
  ipcMain.handle('update:open', safe(() => {
    // Faqat tekshirilgan https havolasi ochiladi, boshqasi emas.
    if (!lastUpdate?.url) throw Error('Yangilanish havolasi yo\u2018q.');
    const u = new URL(lastUpdate.url);
    if (u.protocol !== 'https:') throw Error('Havola xavfsiz emas.');
    // Foydalanuvchi "o'zim yuklab olaman" desa, fon rejimidagi avtomatik
    // yuklashni to'xtatamiz — bir xil ~100MB ikki marta yuklanmasin.
    if (phase.phase === 'downloading' && dlAbort) { try { dlAbort.abort(); } catch {} }
    clearAutoInstall();
    return shell.openExternal(u.href);
  }));

  if (updateSettings.enabled && updateSettings.feedUrl) {
    setTimeout(runUpdateCheck, 4000);
    const timer = setInterval(runUpdateCheck, updateSettings.intervalMs);
    app.on('before-quit', () => { clearInterval(timer); clearAutoInstall(); if (dlAbort) try { dlAbort.abort(); } catch {} });
  }

  const create = () => {
    win = new BrowserWindow({
      width: 1480, height: 960, minWidth: 1000, minHeight: 700,
      title: 'Life Planner', backgroundColor: '#102532',
      titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 24, y: 24 },
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
      }
    });
    // Kirgan bo'lsa to'g'ridan-to'g'ri ilova, aks holda kirish ekrani.
    win.loadFile(path.join(__dirname, loggedIn() ? 'ui/index.html' : 'ui/login.html'));
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    // Har yuklanishda ishlaydi (kirishdan ilovaga o'tishda ham).
    win.webContents.on('did-finish-load', () => {
      if (loggedIn()) {
        startWatching();
        startSync();
        if (migrated.migrated) win.webContents.send('data:migrated', 'Life Desk');
      } else {
        stopWatching();
        stopSync();
      }
    });
    win.on('focus', () => { if (loggedIn()) doSync(); });
    win.on('closed', () => { stopWatching(); stopSync(); win = null; });
  };
  create();
  app.on('activate', () => { if (!win) create(); });
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Life Planner', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'Tahrirlash', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Ko‘rinish', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { label: 'Oyna', submenu: [{ role: 'minimize' }, { role: 'close' }] }
  ]));
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

}
