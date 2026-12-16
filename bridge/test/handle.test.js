import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Core, read, write } from '../src/store.js';
import { handleText, undo } from '../src/handle.js';
import { normalize } from '../src/interpret.js';
import { dailyReport, weeklyReport } from '../src/report.js';
import { loadConfig } from '../src/config.js';
import { nowIn } from '../src/schedule.js';

function env() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ld-h-'));
  const cfg = loadConfig({
    dataFile: path.join(dir, 'life-planner.json'),
    backupDir: path.join(dir, 'Backups'),
    stateFile: path.join(dir, 'state.json'),
    telegramToken: 'x', geminiKey: 'x', allowedChatIds: ['1']
  });
  return { cfg, state: { offset: 0, seen: [], lastBackup: '' }, dir };
}

test('/yordam modelga murojaat qilmaydi', async () => {
  const { cfg, state } = env();
  const r = await handleText(cfg, state, '/yordam');
  assert.match(r.text, /Life Planner boti/);
});

test('/holat fayl holatini ko‘rsatadi', async () => {
  const { cfg, state } = env();
  const r = await handleText(cfg, state, '/holat');
  assert.match(r.text, /Zaxiralar/);
  assert.match(r.text, /gemini/);
});

test('noma’lum buyruq', async () => {
  const { cfg, state } = env();
  const r = await handleText(cfg, state, '/nimadir');
  assert.match(r.text, /Bunday buyruq yo‘q/);
});

test('/bugun hisobot beradi', async () => {
  const { cfg, state } = env();
  const db = Core.blank();
  // Hisobot cfg.timezone (Asia/Tashkent) kunini ishlatadi; sinov UTC'da
  // ishlaganda Core.day() tungi yarimda mos kelmaydi — bir xil kunni olamiz.
  const today = nowIn(cfg.timezone).date;
  db.tasks.push({ id: 't1', title: 'Ish', date: today, done: true, completedAt: today });
  write(cfg.dataFile, cfg.backupDir, db);
  const r = await handleText(cfg, state, '/bugun');
  assert.match(r.text, /kunlik hisobot/);
  assert.match(r.text, /1\/1/);
});

test('/bekor zaxira yo‘qligida tushunarli xato', () => {
  const { cfg, state } = env();
  assert.throws(() => undo(cfg, state), /zaxira topilmadi/);
});

test('/bekor oxirgi holatni qaytaradi', () => {
  const { cfg, state } = env();
  const db = Core.blank();
  write(cfg.dataFile, cfg.backupDir, db);
  db.notes.push({ id: 'n1', title: 'Birinchi' });
  write(cfg.dataFile, cfg.backupDir, db);           // zaxira: bo'sh holat
  const backups = fs.readdirSync(cfg.backupDir).sort();
  state.lastBackup = path.join(cfg.backupDir, backups[backups.length - 1]);
  undo(cfg, state);
  assert.deepEqual(read(cfg.dataFile).notes, []);
});

test('normalize — massiv, obyekt va "op" nomi', () => {
  assert.equal(normalize([{ op: 'note.add', title: 'a' }]).ops[0].kind, 'note.add');
  assert.equal(normalize({ ops: [{ kind: 'note.add', title: 'a' }] }).ops.length, 1);
  assert.equal(normalize({ kind: 'note.add', title: 'a' }).ops.length, 1);
  assert.equal(normalize({ action: 'task.add', title: 'a' }).ops[0].kind, 'task.add');
});

test('normalize — noma’lum amal tashlanadi', () => {
  const r = normalize({ ops: [{ kind: 'rm.rf', title: 'x' }, { kind: 'note.add', title: 'y' }] });
  assert.equal(r.ops.length, 1);
  assert.equal(r.dropped, 1);
});

test('normalize — buzuq sana olib tashlanadi', () => {
  const r = normalize({ ops: [{ kind: 'task.add', title: 'x', date: '2026-13-45' }] });
  assert.equal(r.ops[0].date, undefined);
});

test('normalize — bo‘sh va noto‘g‘ri kirish', () => {
  for (const bad of [null, undefined, 'matn', 42, {}, { ops: 'yo‘q' }]) {
    assert.deepEqual(normalize(bad).ops, [], JSON.stringify(bad));
  }
});

test('hisobot — bo‘sh kun ham yiqilmaydi', () => {
  const db = Core.blank();
  assert.match(dailyReport(db), /hech narsa yozilmagan/);
  assert.match(weeklyReport(db), /Hafta/);
});

test('hisobot — streak va moliya ko‘rinadi', () => {
  const db = Core.blank();
  const today = Core.day();
  db.habits.push({ id: 'h1', title: 'Erta turish', target: 1, start: Core.add(today, -5), weekdays: [0,1,2,3,4,5,6], logs: Object.fromEntries(Core.days(Core.add(today, -4), 5).map(d => [d, 1])) });
  db.transactions.push({ id: 'x1', title: 'Non', type: 'expense', amount: 50000, date: today });
  const r = dailyReport(db, today);
  assert.match(r, /Erta turish 5 kun/);
  assert.match(r, /50\s000/);
});

test('zaxira papkasi yo‘q bo‘lsa ham /holat ishlaydi', async () => {
  const { cfg, state } = env();
  const r = await handleText(cfg, state, '/holat');
  assert.match(r.text, /Zaxiralar: 0 ta/);
});
