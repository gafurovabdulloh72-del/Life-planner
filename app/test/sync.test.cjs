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

test('base known, both changed -> push (local wins)', () => {
  const base = sync.hashData(Core.blank());
  const local = withTask();
  const serverData = Core.blank(); serverData.notes.push({ id: 'n1', title: 'Server note' });
  const r = sync.reconcile({ localData: local, baseHash: base, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.action, 'push');
  assert.equal(r.reason, 'conflict-local-wins');
});

test('first sync (no base), local empty, server has data -> adopt', () => {
  const r = sync.reconcile({ localData: Core.blank(), baseHash: null, server: { data: withTask(), updatedAt: 't' } });
  assert.equal(r.action, 'adopt');
});

test('first sync (no base), local has data, server has data -> push', () => {
  const serverData = Core.blank(); serverData.notes.push({ id: 'n1', title: 'Server note' });
  const r = sync.reconcile({ localData: withTask(), baseHash: null, server: { data: serverData, updatedAt: 't' } });
  assert.equal(r.action, 'push');
  assert.equal(r.reason, 'first-local-wins');
});

test('readMeta/writeMeta round-trips', () => {
  const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
  const f = path.join(os.tmpdir(), 'lp-sync-' + Date.now() + '.json');
  assert.deepEqual(sync.readMeta(f), {});
  sync.writeMeta(f, { baseHash: 'x', baseUpdatedAt: 't', lastSyncAt: 1 });
  assert.deepEqual(sync.readMeta(f), { baseHash: 'x', baseUpdatedAt: 't', lastSyncAt: 1 });
  fs.unlinkSync(f);
});
