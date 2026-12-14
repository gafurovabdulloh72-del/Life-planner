/** Bitta xabarni oxirigacha ishlash: matn/ovoz -> amallar -> bazaga yozish -> javob matni. */
import fs from 'node:fs';
import path from 'node:path';
import { Core, read, write, acquireLock } from './store.js';
import { interpret } from './interpret.js';
import { applyAll } from './ops.js';
import { dailyReport, weeklyReport } from './report.js';
import * as activity from './activity.js';
import * as log from './log.js';

const HELP = `*Life Planner boti*

Shunchaki gapiring yoki yozing — qolganini o‘zim qilaman:
· "ertalab 5 da turdim"
· "50 ming non va sutga ketdi"
· "ertaga soat 10 da shifokorga borishim kerak"
· "Atomic Habits dan 25 bet o‘qidim"
· "7 soat uxladim, kayfiyat yaxshi"

Buyruqlar:
/bugun — bugungi hisobot
/hafta — haftalik hisobot
/bekor — oxirgi yozuvni qaytarish
/holat — bot va fayl holati
/yordam — shu ro‘yxat`;

/** Zaxira papkasidagi fayllar (papka bo'lmasa — bo'sh ro'yxat). */
function backupNames(dir) {
  try { return fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort(); }
  catch { return []; }
}

/** Oxirgi yozuvdan oldingi zaxirani qaytarish. */
export function undo(cfg, state) {
  if (!state.lastBackup || !fs.existsSync(state.lastBackup)) {
    throw new Error('Qaytaradigan zaxira topilmadi.');
  }
  const release = acquireLock(cfg.dataFile);
  try {
    const data = Core.validate(JSON.parse(fs.readFileSync(state.lastBackup, 'utf8')));
    write(cfg.dataFile, cfg.backupDir, data);
    const name = path.basename(state.lastBackup);
    state.lastBackup = '';
    return `Oxirgi o‘zgarish bekor qilindi (${name}).`;
  } finally { release(); }
}

function statusText(cfg, state) {
  let size = 'yo‘q', when = '—';
  try {
    const st = fs.statSync(cfg.dataFile);
    size = (st.size / 1024).toFixed(1) + ' KB';
    when = new Date(st.mtimeMs).toLocaleString('ru-RU');
  } catch {}
  const count = backupNames(cfg.backupDir).length;
  return [
    '*Holat*',
    `Fayl: ${size}, oxirgi o‘zgarish ${when}`,
    `Zaxiralar: ${count} ta`,
    `Ovoz: ${cfg.transcribeProvider} (${cfg.transcribeProvider === 'gemini' ? cfg.transcribeModel : cfg.elevenModel})`,
    `Matn: ${cfg.interpretProvider} (${cfg.interpretProvider === 'claude' ? cfg.claudeModel : cfg.interpretModel})`,
    `Kunlik hisobot: ${cfg.dailyReportAt || 'o‘chiq'} · haftalik: ${cfg.weeklyReportAt || 'o‘chiq'}`
  ].join('\n');
}

/**
 * @returns {{text:string, parseMode?:string}} foydalanuvchiga yuboriladigan javob
 */
export async function handleText(cfg, state, raw, { transcribed = false } = {}) {
  const body = String(raw || '').trim();
  const cmd = body.toLowerCase().replace(/@\w+$/, '');

  if (/^\/(start|yordam|help)$/.test(cmd)) return { text: HELP, parseMode: 'Markdown' };
  if (/^\/holat$/.test(cmd)) return { text: statusText(cfg, state), parseMode: 'Markdown' };
  if (/^\/bekor$/.test(cmd)) return { text: undo(cfg, state) };
  if (/^\/bugun$/.test(cmd)) return { text: dailyReport(read(cfg.dataFile)), parseMode: 'Markdown' };
  if (/^\/hafta$/.test(cmd)) return { text: weeklyReport(read(cfg.dataFile)), parseMode: 'Markdown' };
  if (cmd.startsWith('/')) return { text: 'Bunday buyruq yo‘q. /yordam ni bosing.' };
  if (!body) return { text: 'Bo‘sh xabar.' };

  // 1) Bazani o'qiymiz (kontekst uchun), 2) modeldan amallarni olamiz, 3) lock ichida yozamiz.
  const dbForContext = read(cfg.dataFile);
  const parsed = await interpret(cfg, body, dbForContext);

  if (!parsed.ops.length) {
    activity.record(cfg, { voice: transcribed, text: body, question: parsed.question });
    const head = transcribed ? `\u{1F3A4} _${body}_\n\n` : '';
    return { text: head + (parsed.question || 'Tushunmadim.'), parseMode: 'Markdown' };
  }

  const release = acquireLock(cfg.dataFile);
  let result;
  try {
    const db = read(cfg.dataFile);
    result = applyAll(db, parsed.ops);
    if (result.done.length) {
      // Yozishdan oldingi holatni /bekor uchun eslab qolamiz.
      const before = backupNames(cfg.backupDir).slice(-1)[0];
      write(cfg.dataFile, cfg.backupDir, db);
      const made = backupNames(cfg.backupDir).slice(-1)[0];
      if (made && made !== before) state.lastBackup = path.join(cfg.backupDir, made);
    }
  } finally { release(); }

  activity.record(cfg, {
    voice: transcribed,
    text: body,
    applied: result.done.map(d => d.summary),
    failed: result.failed.map(f => f.error),
    question: parsed.question
  });

  const lines = [];
  if (transcribed) lines.push(`\u{1F3A4} _${body}_`, '');
  for (const d of result.done) lines.push(`✅ ${d.summary}`);
  for (const f of result.failed) lines.push(`⚠️ ${f.error}`);
  if (parsed.question) lines.push('', parsed.question);
  if (!result.done.length && !result.failed.length) lines.push('Hech narsa yozilmadi.');
  log.info('qo‘llandi', { ops: result.done.length, xato: result.failed.length });
  return { text: lines.join('\n'), parseMode: 'Markdown' };
}
