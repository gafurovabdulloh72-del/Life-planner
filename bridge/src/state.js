import fs from 'node:fs';
import path from 'node:path';

const EMPTY = { offset: 0, lastDailyReport: '', lastWeeklyReport: '', lastBackup: '', seen: [] };

export function loadState(file) {
  try { return { ...EMPTY, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
  catch { return { ...EMPTY }; }
}

export function saveState(file, state) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch { /* holat fayli yo'qolsa ham bot ishlayveradi */ }
}
