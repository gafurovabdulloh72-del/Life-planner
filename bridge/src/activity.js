/**
 * Ko'prik faoliyati: ilova ko'rsatadigan "oxirgi xabarlar" ro'yxati va
 * "bot ishlayaptimi" signali. Ikkalasi ham ma'lumot faylidan alohida turadi,
 * shuning uchun life-planner.json sxemasiga tegmaydi.
 */
import fs from 'node:fs';
import path from 'node:path';

const MAX_ENTRIES = 100;

export const logPath = (cfg) => path.join(path.dirname(cfg.dataFile), 'bridge-activity.json');
export const statusPath = (cfg) => path.join(path.dirname(cfg.dataFile), 'bridge-status.json');

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJson(file, value) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch { /* jurnal yozilmasa ham bot ishlayveradi */ }
}

/** Bitta xabar natijasini jurnalga qo'shadi. */
export function record(cfg, entry) {
  const file = logPath(cfg);
  const list = readJson(file, []);
  const safe = {
    at: new Date().toISOString(),
    voice: !!entry.voice,
    text: String(entry.text || '').slice(0, 500),
    applied: (entry.applied || []).map(s => String(s).slice(0, 200)).slice(0, 20),
    failed: (entry.failed || []).map(s => String(s).slice(0, 200)).slice(0, 20),
    question: String(entry.question || '').slice(0, 300)
  };
  writeJson(file, [...list, safe].slice(-MAX_ENTRIES));
  return safe;
}

export function readLog(cfg) { return readJson(logPath(cfg), []); }

/** Ilova "bot tirikmi" deb bilishi uchun vaqti-vaqti bilan yangilanadigan belgi. */
export function heartbeat(cfg, extra = {}) {
  const prev = readJson(statusPath(cfg), {});
  writeJson(statusPath(cfg), {
    startedAt: prev.startedAt || new Date().toISOString(),
    ...prev, ...extra,
    lastSeen: new Date().toISOString()
  });
}

export function markStart(cfg, extra = {}) {
  writeJson(statusPath(cfg), {
    startedAt: new Date().toISOString(),
    lastSeen: new Date().toISOString(),
    pid: process.pid,
    ...extra
  });
}
