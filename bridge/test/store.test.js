import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Core, read, write, acquireLock, transact } from '../src/store.js';

function tmp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ld-'));
  return { dir, dataFile: path.join(dir, 'life-planner.json'), backupDir: path.join(dir, 'Backups') };
}

test('fayl bo‘lmasa bo‘sh baza qaytadi', () => {
  const t = tmp();
  const db = read(t.dataFile);
  assert.equal(db.schemaVersion, 1);
  assert.deepEqual(db.tasks, []);
});

test('yozilgan narsa aynan o‘qiladi', () => {
  const t = tmp();
  const db = Core.blank();
  db.tasks.push({ id: 'a1', title: 'Sinov', done: false });
  write(t.dataFile, t.backupDir, db);
  assert.equal(read(t.dataFile).tasks[0].title, 'Sinov');
});

test('ikkinchi yozuvda zaxira paydo bo‘ladi', () => {
  const t = tmp();
  const db = Core.blank();
  write(t.dataFile, t.backupDir, db);
  assert.equal(fs.existsSync(t.backupDir), false, 'birinchi yozuvda zaxira kerak emas');
  db.notes.push({ id: 'n1', title: 'Izoh' });
  write(t.dataFile, t.backupDir, db);
  const backups = fs.readdirSync(t.backupDir).filter(n => n.endsWith('.json'));
  assert.equal(backups.length, 1);
});

test('buzuq JSON tushunarli xato beradi', () => {
  const t = tmp();
  fs.mkdirSync(path.dirname(t.dataFile), { recursive: true });
  fs.writeFileSync(t.dataFile, '{ bu json emas');
  assert.throws(() => read(t.dataFile), /buzilgan/);
});

test('sxemaga mos kelmagan fayl yozilmaydi', () => {
  const t = tmp();
  assert.throws(() => write(t.dataFile, t.backupDir, { schemaVersion: 7 }), /formatidagi/);
  assert.equal(fs.existsSync(t.dataFile), false);
});

test('lock band bo‘lsa ikkinchi urinish kutadi va xato beradi', () => {
  const t = tmp();
  fs.mkdirSync(t.dir, { recursive: true });
  const release = acquireLock(t.dataFile, { waitMs: 100 });
  assert.throws(() => acquireLock(t.dataFile, { waitMs: 200 }), /band/);
  release();
  const again = acquireLock(t.dataFile, { waitMs: 100 });
  again();
});

test('eskirgan lock avtomatik olib tashlanadi', () => {
  const t = tmp();
  fs.mkdirSync(t.dir, { recursive: true });
  const lp = t.dataFile + '.lock';
  fs.writeFileSync(lp, '{}');
  fs.utimesSync(lp, new Date(Date.now() - 120_000), new Date(Date.now() - 120_000));
  const release = acquireLock(t.dataFile, { waitMs: 500 });
  release();
  assert.equal(fs.existsSync(lp), false);
});

test('transact o‘qib-yozadi va lockni qaytaradi', () => {
  const t = tmp();
  transact(t, (db) => { db.notes.push({ id: 'x1', title: 'Transact' }); });
  assert.equal(read(t.dataFile).notes[0].title, 'Transact');
  assert.equal(fs.existsSync(t.dataFile + '.lock'), false);
});

test('transact ichidagi xato faylni o‘zgartirmaydi', () => {
  const t = tmp();
  write(t.dataFile, t.backupDir, Core.blank());
  assert.throws(() => transact(t, () => { throw new Error('to‘xta'); }), /to‘xta/);
  assert.deepEqual(read(t.dataFile).notes, []);
  assert.equal(fs.existsSync(t.dataFile + '.lock'), false);
});

test('zaxiralar 60 tadan oshmaydi', () => {
  const t = tmp();
  fs.mkdirSync(t.backupDir, { recursive: true });
  for (let i = 0; i < 70; i++) {
    fs.writeFileSync(path.join(t.backupDir, `life-planner-2020-01-01T00-00-${String(i).padStart(2, '0')}.json`), '{}');
  }
  write(t.dataFile, t.backupDir, Core.blank());
  write(t.dataFile, t.backupDir, Core.blank());
  const n = fs.readdirSync(t.backupDir).filter(x => x.endsWith('.json')).length;
  assert.ok(n <= 61, `zaxira soni: ${n}`);
});
