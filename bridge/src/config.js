import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { requiredKeys } from './llm.js';

const HOME = os.homedir();

export const DEFAULTS = {
  // Life Planner ilovasi ishlatadigan fayllar
  dataFile: path.join(HOME, 'Library/Application Support/Life Planner/life-planner.json'),
  backupDir: path.join(HOME, 'Library/Application Support/Life Planner/Backups'),
  // Ko'prikning o'z fayllari
  stateFile: path.join(HOME, 'Library/Application Support/Life Planner/bridge-state.json'),
  logFile: path.join(HOME, 'Library/Logs/life-planner-bridge.log'),
  // Telegram
  telegramToken: '',
  allowedChatIds: [],          // bo'sh bo'lsa — hech kim; xavfsizlik uchun majburiy
  // Server (akkaunt) — o'rnatilsa ko'prik ma'lumotni to'g'ridan-to'g'ri serverga yozadi.
  // Bo'sh bo'lsa — eski xulq: lokal faylga yozadi (Mac ilovasi orqali sinxron).
  apiBase: '',                 // masalan https://lifeplanneruz.vercel.app
  bridgeSecret: '',            // serverdagi BRIDGE_SECRET bilan bir xil
  // Modellar: ovozni kim matnga o'giradi, matnni kim amallarga aylantiradi
  transcribeProvider: 'gemini',      // 'gemini' | 'elevenlabs'
  interpretProvider: 'claude',       // 'claude' | 'gemini'
  // Gemini
  geminiKey: '',
  geminiHost: 'generativelanguage.googleapis.com',
  transcribeModel: 'gemini-3.5-transcribe',
  interpretModel: 'gemini-3-flash-preview',
  // Claude (Anthropic)
  claudeKey: '',
  claudeHost: 'api.anthropic.com',
  claudeModel: 'claude-sonnet-5-5',
  // ElevenLabs (muqobil ovoz provayderi)
  elevenKey: '',
  elevenModel: 'scribe_v1',
  // Xulq
  language: 'uz',
  timezone: 'Asia/Tashkent',
  dailyReportAt: '21:30',      // HH:MM, bo'sh bo'lsa o'chadi
  weeklyReportAt: 'sun 20:00', // 'kun HH:MM', bo'sh bo'lsa o'chadi
  confirmBeforeWrite: false,   // true bo'lsa har yozuvdan oldin tasdiq so'raydi
  maxVoiceSeconds: 300
};

const CONFIG_PATH = process.env.LIFE_DESK_BRIDGE_CONFIG
  || path.join(HOME, '.config/life-planner/bridge.json');

function fromEnv() {
  const e = process.env;
  const out = {};
  if (e.TELEGRAM_BOT_TOKEN) out.telegramToken = e.TELEGRAM_BOT_TOKEN;
  if (e.TELEGRAM_CHAT_IDS) out.allowedChatIds = e.TELEGRAM_CHAT_IDS.split(',').map(s => s.trim()).filter(Boolean);
  if (e.GEMINI_API_KEY) out.geminiKey = e.GEMINI_API_KEY;
  if (e.ANTHROPIC_API_KEY) out.claudeKey = e.ANTHROPIC_API_KEY;
  if (e.ELEVENLABS_API_KEY) out.elevenKey = e.ELEVENLABS_API_KEY;
  if (e.LIFE_DESK_DATA_FILE) out.dataFile = e.LIFE_DESK_DATA_FILE;
  if (e.LIFE_PLANNER_API_BASE) out.apiBase = e.LIFE_PLANNER_API_BASE;
  if (e.LIFE_PLANNER_BRIDGE_SECRET) out.bridgeSecret = e.LIFE_PLANNER_BRIDGE_SECRET;
  return out;
}

export function loadConfig(overrides = {}) {
  let file = {};
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      file = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    } catch (e) {
      throw new Error(`Sozlama faylini o'qib bo'lmadi (${CONFIG_PATH}): ${e.message}`);
    }
  }
  const cfg = { ...DEFAULTS, ...file, ...fromEnv(), ...overrides };
  cfg.allowedChatIds = (cfg.allowedChatIds || []).map(String);
  cfg.apiBase = String(cfg.apiBase || '').replace(/\/+$/, '');
  if (cfg.backupDir === DEFAULTS.backupDir && cfg.dataFile !== DEFAULTS.dataFile) {
    cfg.backupDir = path.join(path.dirname(cfg.dataFile), 'Backups');
  }
  return cfg;
}

export function configPath() { return CONFIG_PATH; }

export function assertUsable(cfg) {
  const missing = [];
  if (!cfg.telegramToken) missing.push('telegramToken (TELEGRAM_BOT_TOKEN)');
  for (const [field, env] of requiredKeys(cfg)) {
    if (!cfg[field]) missing.push(`${field} (${env})`);
  }
  if (!cfg.allowedChatIds.length) missing.push('allowedChatIds — kim yozishi mumkinligi');
  if (missing.length) {
    throw new Error(`Sozlama to'liq emas. Yetishmayapti: ${missing.join(', ')}.\nFayl: ${CONFIG_PATH}`);
  }
  return cfg;
}
