/** Bitta xabarni oxirigacha ishlash: matn/ovoz -> amallar -> saqlash -> javob matni.
 *
 * "Do'kon" (store) orqali ishlaydi: lokal fayl yoki server (akkaunt). Shu tufayli
 * bir xil mantiq ikkala rejimda ham ishlaydi. Store berilmasa — lokal fayl.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Core, read, write, acquireLock, makeLocalStore } from './store.js';
import { serverEnabled, confirmLink } from './server.js';
import { interpret } from './interpret.js';
import { applyAll } from './ops.js';
import { dailyReport, weeklyReport } from './report.js';
import { nowIn } from './schedule.js';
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
/ulash KOD — Telegramni akkauntingizga ulash (kodni dasturdan oling)
/bugun — bugungi hisobot
/hafta — haftalik hisobot
/bekor — oxirgi yozuvni qaytarish
/holat — bot va ma‘lumot holati
/yordam — shu ro‘yxat`;

/** Zaxira papkasidagi fayllar (papka bo'lmasa — bo'sh ro'yxat). */
function backupNames(dir) {
  try { return fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort(); }
  catch { return []; }
}

/** Oxirgi yozuvdan oldingi zaxirani qaytarish (lokal rejim, eski imzо saqlanadi). */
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

async function statusText(cfg, state, store) {
  const providers = [
    `Ovoz: ${cfg.transcribeProvider} (${cfg.transcribeProvider === 'gemini' ? cfg.transcribeModel : cfg.elevenModel})`,
    `Matn: ${cfg.interpretProvider} (${cfg.interpretProvider === 'claude' ? cfg.claudeModel : cfg.interpretModel})`,
    `Kunlik hisobot: ${cfg.dailyReportAt || 'o‘chiq'} · haftalik: ${cfg.weeklyReportAt || 'o‘chiq'}`
  ];
  if (store && store.kind === 'server') {
    try {
      const db = await store.read();
      return ['*Holat*', 'Akkaunt: serverga ulangan ✅',
        `Ma‘lumot: ${db.tasks.length} vazifa, ${db.notes.length} eslatma, ${db.habits.length} odat`,
        ...providers].join('\n');
    } catch (e) {
      return ['*Holat*', 'Akkaunt: ' + e.message, ...providers].join('\n');
    }
  }
  let size = 'yo‘q', when = '—';
  try {
    const st = fs.statSync(cfg.dataFile);
    size = (st.size / 1024).toFixed(1) + ' KB';
    when = new Date(st.mtimeMs).toLocaleString('ru-RU');
  } catch {}
  const count = backupNames(cfg.backupDir).length;
  return ['*Holat*', `Fayl: ${size}, oxirgi o‘zgarish ${when}`, `Zaxiralar: ${count} ta`, ...providers].join('\n');
}

/** "/ulash 123456" — kodni shu chatga bog'laydi (faqat server rejimida). */
async function linkCommand(cfg, chatId, body) {
  const code = (body.split(/\s+/)[1] || '').trim();
  if (!code) return { text: 'Kod kerak. Dasturda kod oling va "/ulash 123456" deb yozing.' };
  let r;
  try {
    r = await confirmLink(cfg, code, chatId);
  } catch (e) {
    if (e.transient) throw e;   // tarmoq xatosi — index.js qayta uradi
    return { text: `⚠️ ${e.message}` };
  }
  const who = r.user?.email ? ` (${r.user.email})` : '';
  return { text: `✅ Telegram akkauntingizga ulandi${who}. Endi yozganlaringiz akkauntingizga saqlanadi.` };
}

/**
 * @returns {{text:string, parseMode?:string}} foydalanuvchiga yuboriladigan javob
 */
export async function handleText(cfg, state, raw, { transcribed = false, store = null, chatId = null } = {}) {
  const st = store || makeLocalStore(cfg);
  const body = String(raw || '').trim();
  const cmd = body.toLowerCase().replace(/@\w+$/, '');
  // "Bugun" har doim foydalanuvchi vaqt mintaqasida (host emas) hisoblanadi.
  const today = nowIn(cfg.timezone).date;

  if (/^\/(start|yordam|help)$/.test(cmd)) return { text: HELP, parseMode: 'Markdown' };
  if (/^\/ulash(\s|$)/.test(cmd)) {
    if (!serverEnabled(cfg) || chatId == null) return { text: 'Akkaunt ulash hozircha sozlanmagan.' };
    return linkCommand(cfg, chatId, body);
  }
  if (/^\/holat$/.test(cmd)) return { text: await statusText(cfg, state, st), parseMode: 'Markdown' };
  if (/^\/bekor$/.test(cmd)) {
    const ref = state.undoRef != null ? state.undoRef : (state.lastBackup || null);
    const text = await st.undo(ref);
    state.undoRef = null; state.lastBackup = '';
    return { text };
  }
  if (/^\/bugun$/.test(cmd)) return { text: dailyReport(await st.read(), today), parseMode: 'Markdown' };
  if (/^\/hafta$/.test(cmd)) return { text: weeklyReport(await st.read(), today), parseMode: 'Markdown' };
  if (cmd.startsWith('/')) return { text: 'Bunday buyruq yo‘q. /yordam ni bosing.' };
  if (!body) return { text: 'Bo‘sh xabar.' };

  // 1) Bazani o'qiymiz (kontekst uchun), 2) modeldan amallarni olamiz, 3) saqlaymiz.
  const dbForContext = await st.read();
  const parsed = await interpret(cfg, body, dbForContext, { today });

  if (!parsed.ops.length) {
    activity.record(cfg, { voice: transcribed, text: body, question: parsed.question });
    const head = transcribed ? `\u{1F3A4} _${body}_\n\n` : '';
    return { text: head + (parsed.question || 'Tushunmadim.'), parseMode: 'Markdown' };
  }

  const { result, undoRef } = await st.commit(db => applyAll(db, parsed.ops, { today }));
  if (result.done.length) {
    state.undoRef = undoRef;
    // Lokal rejimda eski imzо uchun yo'lni ham saqlaymiz.
    state.lastBackup = (st.kind === 'local' && typeof undoRef === 'string') ? undoRef : '';
  }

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
  log.info('qo‘llandi', { ops: result.done.length, xato: result.failed.length, rejim: st.kind });
  return { text: lines.join('\n'), parseMode: 'Markdown' };
}
