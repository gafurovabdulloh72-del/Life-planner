#!/usr/bin/env node
/**
 * Life Planner ko'prigi — Telegram ovozli/matnli xabarlarni
 * Life Planner ilovasining ma'lumot fayliga yozadi.
 */
import { loadConfig, assertUsable, configPath } from './config.js';
import * as tg from './telegram.js';
import * as log from './log.js';
import { loadState, saveState } from './state.js';
import { handleText } from './handle.js';
import { transcribe } from './llm.js';
import { read, makeLocalStore } from './store.js';
import { serverEnabled, makeServerStore, getData } from './server.js';
import { dailyReport, weeklyReport } from './report.js';
import { isDue, nowIn } from './schedule.js';
import * as activity from './activity.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let running = true;

/** Xabarda ovoz bormi? (ovozli xabar yoki audio fayl) */
function voicePart(msg) {
  return msg.voice || msg.audio || null;
}

async function processUpdate(cfg, state, update) {
  const msg = update.message || update.edited_message;
  if (!msg) return;
  const chatId = msg.chat.id;

  // Bir xil xabarni ikki marta yozib yubormaslik uchun.
  const key = `${chatId}:${msg.message_id}`;
  if (state.seen.includes(key)) return;
  state.seen = [...state.seen.slice(-200), key];

  // Server sozlangan bo'lsa — shu chatning akkaunti bilan ishlaymiz; aks holda lokal fayl.
  const store = serverEnabled(cfg) ? makeServerStore(cfg, chatId) : makeLocalStore(cfg);
  const opts = { store, chatId };

  const voice = voicePart(msg);
  try {
    if (voice) {
      if (voice.duration && voice.duration > cfg.maxVoiceSeconds) {
        await tg.sendMessage(cfg, chatId, `Ovozli xabar juda uzun (${voice.duration}s). ${cfg.maxVoiceSeconds}s gacha bo‘lsin.`);
        return;
      }
      await tg.sendChatAction(cfg, chatId, 'typing');
      const buffer = await tg.downloadFile(cfg, voice.file_id);
      log.info('ovoz keldi', { duration: voice.duration, bytes: buffer.length });
      const text = await transcribe(cfg, { buffer, mimeType: voice.mime_type || 'audio/ogg' });
      if (!text.trim()) {
        await tg.sendMessage(cfg, chatId, 'Ovozdan hech narsa eshitilmadi. Qayta aytib ko‘ring.');
        return;
      }
      const res = await handleText(cfg, state, text, { ...opts, transcribed: true });
      await tg.sendMessage(cfg, chatId, res.text, res.parseMode ? { parse_mode: res.parseMode } : {});
      return;
    }

    const text = msg.text || msg.caption;
    if (!text) {
      await tg.sendMessage(cfg, chatId, 'Faqat matn va ovozli xabarni tushunaman.');
      return;
    }
    await tg.sendChatAction(cfg, chatId, 'typing');
    const res = await handleText(cfg, state, text, opts);
    await tg.sendMessage(cfg, chatId, res.text, res.parseMode ? { parse_mode: res.parseMode } : {});
  } catch (e) {
    log.error('xabarni ishlashda xato', e);
    await tg.sendMessage(cfg, chatId, `⚠️ ${e.message}`).catch(() => {});
  }
}

/** Hisobot matnini manbadan (server akkaunti yoki lokal fayl) oladi. */
async function reportText(cfg, chatId, makeReport, date) {
  if (serverEnabled(cfg)) {
    const r = await getData(cfg, chatId);   // ulanmagan bo'lsa null
    return r ? makeReport(r.db, date) : null;
  }
  return makeReport(read(cfg.dataFile), date);
}

async function maybeReport(cfg, state) {
  const now = nowIn(cfg.timezone);
  const broadcast = async (makeReport) => {
    for (const chatId of cfg.allowedChatIds) {
      try {
        const text = await reportText(cfg, chatId, makeReport, now.date);
        if (text) await tg.sendMessage(cfg, chatId, text, { parse_mode: 'Markdown' });
      } catch (e) { log.warn('hisobot yuborilmadi', chatId, e.message); }
    }
  };
  if (isDue(cfg.dailyReportAt, cfg.timezone, state.lastDailyReport)) {
    try { await broadcast(dailyReport); state.lastDailyReport = now.date; log.info('kunlik hisobot yuborildi'); }
    catch (e) { log.error('kunlik hisobot', e); }
  }
  if (isDue(cfg.weeklyReportAt, cfg.timezone, state.lastWeeklyReport)) {
    try { await broadcast(weeklyReport); state.lastWeeklyReport = now.date; log.info('haftalik hisobot yuborildi'); }
    catch (e) { log.error('haftalik hisobot', e); }
  }
}

async function main() {
  const cfg = assertUsable(loadConfig());
  log.initLog(cfg.logFile);
  log.info('ko‘prik ishga tushdi', {
    sozlama: configPath(),
    fayl: cfg.dataFile,
    ovoz: cfg.transcribeProvider,
    matn: cfg.interpretProvider
  });

  const me = await tg.getMe(cfg);
  log.info('bot', '@' + me.username);
  activity.markStart(cfg, { bot: '@' + me.username, transcribe: cfg.transcribeProvider, interpret: cfg.interpretProvider });

  const state = loadState(cfg.stateFile);
  let backoff = 1000;

  while (running) {
    try {
      const updates = await tg.getUpdates(cfg, state.offset);
      backoff = 1000;
      for (const u of updates) {
        state.offset = u.update_id + 1;
        if (!tg.isAllowed(cfg, u)) {
          const chat = (u.message || u.edited_message)?.chat;
          log.warn('ruxsatsiz suhbat', chat?.id, chat?.username || '');
          saveState(cfg.stateFile, state);
          continue;
        }
        await processUpdate(cfg, state, u);
        saveState(cfg.stateFile, state);
      }
      await maybeReport(cfg, state);
      saveState(cfg.stateFile, state);
      activity.heartbeat(cfg);
    } catch (e) {
      if (e.transient) {
        log.warn('vaqtincha xato:', e.message, `— ${Math.round(backoff / 1000)}s kutamiz`);
        await sleep(e.retryAfter ? e.retryAfter * 1000 : backoff);
        backoff = Math.min(60_000, backoff * 2);
      } else {
        log.error('halqa xatosi', e);
        await sleep(5000);
      }
    }
  }
  log.info('ko‘prik to‘xtadi');
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { running = false; log.info(`${sig} keldi, to‘xtayapmiz`); setTimeout(() => process.exit(0), 1500); });
}

main().catch(e => { log.error('ishga tushmadi:', e.message); process.exit(1); });
