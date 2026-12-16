'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const sync = require('../src/sync.cjs');
const Core = require('../src/ui/core.js');

function withTask() {
  const d = Core.blank();
  d.tasks.push({ id: 'abc', title: 'Test', date: '2026-12-15' });
  return d;
}

test('isEmpty: blank is empty, data with a task is not', () => {
  assert.equal(sync.isEmpty(Core.blank()), true);
  assert.equal(sync.isEmpty(withTask()), false);
  const withDaily = Core.blank(); withDaily.daily['2026-12-15'] = { water: 3 };
  assert.equal(sync.isEmpty(withDaily), false);
});

test('hashData is stable and distinguishes content', () => {
  assert.equal(sync.hashData(Core.blank()), sync.hashData(Core.blank()));
  assert.notEqual(sync.hashData(Core.blank()), sync.hashData(withTask()));
});

test('server empty + local has data -> push', () => {
  const r = sync.reconcile({ localData: withTask(), baseHash: null, server: { data: null, updatedAt: null } });
  assert.equal(r.action, 'push');
  assert.equal(r.reason, 'server-empty');
});

test('server empty + local empty -> noop', () => {
  const r = sync.reconcile({ localData: Core.blank(), baseHash: null, server: { data: null } });
  assert.equal(r.action, 'noop');
});

test('identical local and server -> noop', () => {
  const data = withTask();
  const r = sync.reconcile({ localData: data, baseHash: 'whatever', server: { data: JSON.parse(JSON.stringify(data)), updatedAt: 't' } });
  assert.equal(r.action, 'noop');
  assert.equal(r.reason, 'equal');
});

test('base known, server changed, local unchanged -> adopt', () => {
  const local = Core.blank();
  const base = sync.hashData(local);
  const r = sync.reconcile({ localData: local, baseHash: base, server: { data: withTask(), updatedAt: 't2' } });
  assert.equal(r.action, 'adopt');
  assert.equal(r.reason, 'server-newer');
});

test('base known, local changed, server unchanged -> push', () => {
  const server = Core.blank();
  const base = sync.hashData(server);
  const r = sync.reconcile({ localData: withTask(), baseHash: base, server: { data: server, updatedAt: 't' } });
  assert.equal(r.action, 'push');
  assert.equal(r.reason, 'local-newer');
});

test('base known, both changed -> merge (no data lost)', () => {
  const base = sync.hashData(Core.blank());
  const local = withTask();
  const serverData = Core.blank(); serverData.notes.push({ id: 'n1', title: 'Server note' });
  const r = sync.reconcile({ localData: local, baseHash: base, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.action, 'merge');
  assert.equal(r.reason, 'conflict-merge');
  // Ikkala tomonning yozuvlari ham saqlanadi.
  assert.equal(r.data.tasks.length, 1, 'mahalliy vazifa saqlandi');
  assert.equal(r.data.notes.length, 1, 'server eslatmasi saqlandi');
  assert.equal(r.dataHash, sync.hashData(r.data));
});

test('first sync (no base), local empty, server has data -> adopt', () => {
  const r = sync.reconcile({ localData: Core.blank(), baseHash: null, server: { data: withTask(), updatedAt: 't' } });
  assert.equal(r.action, 'adopt');
});

test('first sync (no base), local has data, server has data -> merge (no data lost)', () => {
  const serverData = Core.blank(); serverData.notes.push({ id: 'n1', title: 'Server note' });
  const r = sync.reconcile({ localData: withTask(), baseHash: null, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.action, 'merge');
  assert.equal(r.reason, 'first-merge');
  assert.equal(r.data.tasks.length, 1, 'mahalliy vazifa saqlandi');
  assert.equal(r.data.notes.length, 1, 'server eslatmasi saqlandi');
});

test('first-merge: newer server item WINS over stale local item with same id', () => {
  // Relogin/zaxiradan tiklash: mahalliy eskirgan, server yangi — server ustun.
  const local = Core.blank(); local.tasks.push({ id: 't1', title: 'ESKI nom', date: '2026-12-15' });
  const serverData = Core.blank(); serverData.tasks.push({ id: 't1', title: 'YANGI nom', date: '2026-12-15' });
  const r = sync.reconcile({ localData: local, baseHash: null, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.action, 'merge');
  assert.equal(r.data.tasks.length, 1, 'bitta ID — nusxalanmaydi');
  assert.equal(r.data.tasks[0].title, 'YANGI nom', 'server versiyasi qoladi');
});

test('first-merge: local-only item (offline add) is kept', () => {
  const local = Core.blank();
  local.tasks.push({ id: 't1', title: 'Server vazifa', date: '2026-12-15' });
  local.notes.push({ id: 'offline', title: 'Oflayn eslatma' });
  const serverData = Core.blank(); serverData.tasks.push({ id: 't1', title: 'Server vazifa', date: '2026-12-15' });
  const r = sync.reconcile({ localData: local, baseHash: null, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.data.notes.length, 1, 'oflayn qo‘shilgan eslatma yo‘qolmadi');
});

test('conflict-merge: local item WINS over server item with same id (active device)', () => {
  const base = sync.hashData(Core.blank());
  const local = Core.blank(); local.tasks.push({ id: 't1', title: 'MAHALLIY', date: '2026-12-15' });
  const serverData = Core.blank(); serverData.tasks.push({ id: 't1', title: 'SERVER', date: '2026-12-15' });
  const r = sync.reconcile({ localData: local, baseHash: base, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.reason, 'conflict-merge');
  assert.equal(r.data.tasks[0].title, 'MAHALLIY', 'joriy qurilma ustun');
});

test('merge: daily entries from both sides are combined', () => {
  const local = Core.blank(); local.daily['2026-12-15'] = { water: 5 };
  const serverData = Core.blank(); serverData.daily['2026-12-16'] = { water: 3 };
  const r = sync.reconcile({ localData: local, baseHash: null, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.data.daily['2026-12-15'].water, 5);
  assert.equal(r.data.daily['2026-12-16'].water, 3);
});

test('merged data stays valid (Core.validate accepts it)', () => {
  const local = Core.blank();
  local.tasks.push({ id: 'a', title: 'A', date: '2026-12-15' });
  local.notes.push({ id: 'b', title: 'B' });
  const serverData = Core.blank();
  serverData.tasks.push({ id: 'c', title: 'C', date: '2026-12-16' });
  serverData.notes.push({ id: 'b', title: 'B server' });
  const r = sync.reconcile({ localData: local, baseHash: null, server: { data: serverData, updatedAt: 't' } });
  assert.doesNotThrow(() => Core.validate(JSON.parse(JSON.stringify(r.data))));
  // Takror ID yo‘q.
  const ids = r.data.notes.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, 'birlashmada takror ID yo‘q');
});

test('readMeta/writeMeta round-trips', () => {
  const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
  const f = path.join(os.tmpdir(), 'lp-sync-' + Date.now() + '.json');
  assert.deepEqual(sync.readMeta(f), {});
  sync.writeMeta(f, { baseHash: 'x', baseUpdatedAt: 't', lastSyncAt: 1 });
  assert.deepEqual(sync.readMeta(f), { baseHash: 'x', baseUpdatedAt: 't', lastSyncAt: 1 });
  fs.unlinkSync(f);
});
