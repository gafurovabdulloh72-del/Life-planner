import fs from 'node:fs';
import path from 'node:path';

let stream = null;

export function initLog(file) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    stream = fs.createWriteStream(file, { flags: 'a', mode: 0o600 });
  } catch { stream = null; }
}

function line(level, args) {
  const msg = `${new Date().toISOString()} [${level}] ` +
    args.map(a => a instanceof Error ? (a.stack || a.message) : typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
  if (level === 'error') console.error(msg); else console.log(msg);
  if (stream) stream.write(msg + '\n');
}

export const info = (...a) => line('info', a);
export const warn = (...a) => line('warn', a);
export const error = (...a) => line('error', a);
