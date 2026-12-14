const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { migrate } = require('../src/migrate.cjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lp-mig-'));

function makeOld(root, { backups = 2 } = {}) {
  const old = path.join(root, 'Life Desk');
  fs.mkdirSync(path.join(old, 'Backups'), { recursive: true });
  fs.writeFileSync(path.join(old, 'life-desk.json'), JSON.stringify({ schemaVersion: 1, tasks: ['sinov'] }));
  fs.writeFileSync(path.join(old, 'bridge-state.json'), '{"offset":7}');
  for (let i = 0; i < backups; i++) {
    fs.writeFileSync(path.join(old, 'Backups', `life-desk-2026-12-0${i}.json`), '{}');
  }
  return old;
}

test('eski papka ko‘chiriladi va fayl nomi yangilanadi', () => {
  const root = tmp();
  makeOld(root);
  const r = migrate(root);
  assert.equal(r.migrated, true);
  const neu = path.join(root, 'Life Planner');
  assert.ok(fs.existsSync(path.join(neu, 'life-planner.json')), 'asosiy fayl ko‘chdi va nomi o‘zgardi');
  assert.ok(fs.existsSync(path.join(neu, 'bridge-state.json')), 'boshqa fayllar ham ko‘chdi');
  assert.equal(JSON.parse(fs.readFileSync(path.join(neu, 'life-planner.json'), 'utf8')).tasks[0], 'sinov');
});

test('zaxiralar papkasi butunlayicha ko‘chadi', () => {
  const root = tmp();
  makeOld(root, { backups: 5 });
  migrate(root);
  const b = path.join(root, 'Life Planner', 'Backups');
  assert.equal(fs.readdirSync(b).length, 5);
});

test('eski papka o‘chirilmaydi', () => {
  const root = tmp();
  makeOld(root);
  migrate(root);
  assert.ok(fs.existsSync(path.join(root, 'Life Desk', 'life-desk.json')), 'eski nusxa joyida qoladi');
});

test('yangi papka allaqachon bo‘lsa tegilmaydi', () => {
  const root = tmp();
  makeOld(root);
  const neu = path.join(root, 'Life Planner');
  fs.mkdirSync(neu);
  fs.writeFileSync(path.join(neu, 'life-planner.json'), '{"yangi":true}');
  const r = migrate(root);
  assert.equal(r.migrated, false);
  assert.equal(r.reason, 'already');
  assert.equal(JSON.parse(fs.readFileSync(path.join(neu, 'life-planner.json'), 'utf8')).yangi, true,
    'mavjud ma’lumot ustiga yozilmaydi');
});

test('ko‘chiradigan narsa bo‘lmasa xato bermaydi', () => {
  const r = migrate(tmp());
  assert.equal(r.migrated, false);
  assert.equal(r.reason, 'nothing');
});

test('ikki marta chaqirilsa ikkinchisi hech narsa qilmaydi', () => {
  const root = tmp();
  makeOld(root);
  assert.equal(migrate(root).migrated, true);
  assert.equal(migrate(root).migrated, false);
});

test('yarim ko‘chirilgan papka qolib ketmaydi', () => {
  const root = tmp();
  const old = makeOld(root);
  // O'qib bo'lmaydigan fayl qo'shib, ko'chirishni ataylab buzamiz
  const bad = path.join(old, 'yomon.json');
  fs.writeFileSync(bad, '{}');
  fs.chmodSync(bad, 0o000);
  const r = migrate(root);
  fs.chmodSync(bad, 0o644);
  if (r.migrated) return; // root sifatida ishlasak huquq to'sig'i yo'q — bu holat sinovga tegishli emas
  assert.equal(fs.existsSync(path.join(root, 'Life Planner')), false, 'muvaffaqiyatsiz ko‘chirishdan iz qolmaydi');
  assert.equal(fs.existsSync(path.join(root, 'Life Planner.ko-chirilmoqda')), false, 'vaqtinchalik papka tozalanadi');
});
