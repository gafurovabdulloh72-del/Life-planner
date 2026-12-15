import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));

// Ilovaning o'z mantig'i — bir xil qoidalar bilan tekshiramiz.
export const Core = require(path.join(here, '../../app/src/ui/core.js'));

const MAX_BYTES = 30 * 1024 * 1024;
const LOCK_STALE_MS = 30_000;

export function lockPath(dataFile) { return dataFile + '.lock'; }

/** Faylni band qilish. Ilova ham shu lockni ishlatadi, shuning uchun ikkalasi bir vaqtda yozmaydi. */
export function acquireLock(dataFile, { waitMs = 5000, owner = 'bridge' } = {}) {
  const lp = lockPath(dataFile);
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      const fd = fs.openSync(lp, 'wx', 0o600);
      fs.writeFileSync(fd, JSON.stringify({ owner, pid: process.pid, at: Date.now() }));
      fs.closeSync(fd);
      return () => { try { fs.unlinkSync(lp); } catch {} };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let stale = false;
      try {
        const st = fs.statSync(lp);
        stale = Date.now() - st.mtimeMs > LOCK_STALE_MS;
      } catch { stale = true; }
      if (stale) { try { fs.unlinkSync(lp); } catch {} continue; }
      if (Date.now() > deadline) throw new Error('Ma’lumot fayli band (lock). Keyinroq urinib ko‘ring.');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 120);
    }
  }
}

export function read(dataFile) {
  if (!fs.existsSync(dataFile)) return Core.blank();
  const st = fs.statSync(dataFile);
  if (st.size > MAX_BYTES) throw new Error('Ma’lumot fayli 30 MB dan katta.');
  const raw = fs.readFileSync(dataFile, 'utf8');
  let parsed;
  try { parsed = JSON.parse(raw); }
  catch (e) { throw new Error('life-planner.json buzilgan: ' + e.message); }
  return Core.validate(parsed);
}

/** Zaxira + atomik yozuv — ilovadagi mantiqning aynan o'zi. */
export function write(dataFile, backupDir, db, { backup = true } = {}) {
  Core.validate(db);
  const json = JSON.stringify(db, null, 2);
  if (json.length > MAX_BYTES) throw new Error('Ma’lumot fayli 30 MB dan oshib ketdi.');
  if (backup && fs.existsSync(dataFile)) {
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(dataFile, path.join(backupDir, `life-planner-${stamp}.json`));
    const old = fs.readdirSync(backupDir).filter(n => n.endsWith('.json')).sort();
    for (const n of old.slice(0, -60)) { try { fs.unlinkSync(path.join(backupDir, n)); } catch {} }
  }
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const tmp = dataFile + '.tmp';
  let fd;
  try {
    fd = fs.openSync(tmp, 'w', 0o600);
    fs.writeFileSync(fd, json);
    fs.fsyncSync(fd);
  } finally { if (fd !== undefined) fs.closeSync(fd); }
  fs.renameSync(tmp, dataFile);
  return db;
}

/** O'qi -> o'zgartir -> yoz, hammasi bitta lock ichida. */
export function transact(cfg, fn) {
  const release = acquireLock(cfg.dataFile);
  try {
    const db = read(cfg.dataFile);
    const result = fn(db);
    write(cfg.dataFile, cfg.backupDir, db);
    return result;
  } finally { release(); }
}

function backupNames(dir) {
  try { return fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort(); }
  catch { return []; }
}

/**
 * Lokal faylga saqlaydigan "do'kon" — ilovaning ma'lumot fayli bilan ishlaydi.
 * Yagona interfeys: read(), commit(fn) -> {result, changed, undoRef}, undo(undoRef).
 * (Server rejimidagi do'kon server.js da — bir xil interfeys.)
 */
export function makeLocalStore(cfg) {
  return {
    kind: 'local',
    read: () => read(cfg.dataFile),
    commit(fn) {
      const release = acquireLock(cfg.dataFile);
      try {
        const db = read(cfg.dataFile);
        const result = fn(db);
        let undoRef = null;
        if (result.done && result.done.length) {
          const before = backupNames(cfg.backupDir).slice(-1)[0];
          write(cfg.dataFile, cfg.backupDir, db);
          const made = backupNames(cfg.backupDir).slice(-1)[0];
          if (made && made !== before) undoRef = path.join(cfg.backupDir, made);
        }
        return { result, changed: !!(result.done && result.done.length), undoRef };
      } finally { release(); }
    },
    undo(undoRef) {
      if (!undoRef || !fs.existsSync(undoRef)) throw new Error('Qaytaradigan zaxira topilmadi.');
      const release = acquireLock(cfg.dataFile);
      try {
        const data = Core.validate(JSON.parse(fs.readFileSync(undoRef, 'utf8')));
        write(cfg.dataFile, cfg.backupDir, data);
        return `Oxirgi o‘zgarish bekor qilindi (${path.basename(undoRef)}).`;
      } finally { release(); }
    }
  };
}
