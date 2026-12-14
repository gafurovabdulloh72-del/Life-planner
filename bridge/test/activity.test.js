import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { record, readLog, heartbeat, markStart, statusPath, logPath } from '../src/activity.js';

const env = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ld-a-'));
  return { dataFile: path.join(dir, 'life-planner.json') };
};

test('jurnal yoziladi va o‘qiladi', () => {
  const cfg = env();
  record(cfg, { voice: true, text: 'ertalab 5 da turdim', applied: ['Erta turish belgilandi'] });
  const list = readLog(cfg);
  assert.equal(list.length, 1);
  assert.equal(list[0].voice, true);
  assert.equal(list[0].applied[0], 'Erta turish belgilandi');
  assert.ok(list[0].at);
});

test('jurnal 100 tadan oshmaydi', () => {
  const cfg = env();
  for (let i = 0; i < 130; i++) record(cfg, { text: 'xabar ' + i });
  const list = readLog(cfg);
  assert.equal(list.length, 100);
  assert.equal(list[99].text, 'xabar 129');
});

test('juda uzun matn qisqartiriladi', () => {
  const cfg = env();
  record(cfg, { text: 'a'.repeat(5000), applied: Array.from({ length: 50 }, () => 'b'.repeat(900)) });
  const e = readLog(cfg)[0];
  assert.equal(e.text.length, 500);
  assert.equal(e.applied.length, 20);
  assert.equal(e.applied[0].length, 200);
});

test('buzuq jurnal fayli bo‘sh ro‘yxat beradi', () => {
  const cfg = env();
  fs.mkdirSync(path.dirname(logPath(cfg)), { recursive: true });
  fs.writeFileSync(logPath(cfg), 'json emas');
  assert.deepEqual(readLog(cfg), []);
  record(cfg, { text: 'yangi' });
  assert.equal(readLog(cfg).length, 1);
});

test('holat belgisi yoziladi, heartbeat startedAt ni saqlaydi', async () => {
  const cfg = env();
  markStart(cfg, { bot: '@test_bot' });
  const first = JSON.parse(fs.readFileSync(statusPath(cfg), 'utf8'));
  await new Promise(r => setTimeout(r, 10));
  heartbeat(cfg);
  const second = JSON.parse(fs.readFileSync(statusPath(cfg), 'utf8'));
  assert.equal(second.startedAt, first.startedAt);
  assert.equal(second.bot, '@test_bot');
  assert.ok(second.lastSeen >= first.lastSeen);
});
