const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../src/ui/core.js');

test('blank() to‘g‘ri bazani beradi', () => {
  const db = Core.blank();
  assert.equal(db.schemaVersion, 1);
  for (const k of Core.collections) assert.ok(Array.isArray(db[k]), k);
  Core.validate(db);
});

test('sana funksiyalari', () => {
  assert.equal(Core.add('2026-12-14', 1), '2026-12-15');
  assert.equal(Core.add('2026-12-31', 1), '2027-01-01');
  assert.equal(Core.week('2026-12-14'), '2026-12-14'); // dushanba
  assert.equal(Core.week('2026-12-20'), '2026-12-14'); // yakshanba -> o'sha hafta
  assert.deepEqual(Core.days('2026-12-14', 3), ['2026-12-14', '2026-12-15', '2026-12-16']);
});

test('validDate', () => {
  assert.ok(Core.validDate('2026-02-28'));
  assert.ok(!Core.validDate('2026-02-30'));
  assert.ok(!Core.validDate('2026-13-01'));
  assert.ok(!Core.validDate('14-12-2026'));
});

test('occurs — takrorlanish turlari', () => {
  const daily = { date: '2026-12-14', repeat: 'daily' };
  assert.ok(Core.occurs(daily, '2026-12-20'));
  assert.ok(!Core.occurs(daily, '2026-12-13'));

  const weekdays = { date: '2026-12-14', repeat: 'weekdays' };
  assert.ok(Core.occurs(weekdays, '2026-12-18'));   // juma
  assert.ok(!Core.occurs(weekdays, '2026-12-20'));  // yakshanba

  const weekly = { date: '2026-12-14', repeat: 'weekly' };
  assert.ok(Core.occurs(weekly, '2026-12-21'));
  assert.ok(!Core.occurs(weekly, '2026-12-22'));
});

test('validate — buzuq ma’lumotni rad etadi', () => {
  assert.throws(() => Core.validate({ schemaVersion: 2 }), /formatidagi/);
  const db = Core.blank();
  db.tasks.push({ id: 'a', title: 'x' });
  db.tasks.push({ id: 'a', title: 'y' });
  assert.throws(() => Core.validate(db), /ID/);
});

test('streak — uzilishda to‘xtaydi', () => {
  const h = { id: 'h', title: 'T', target: 1, start: '2026-12-01', weekdays: [0,1,2,3,4,5,6],
    logs: { '2026-12-12': 1, '2026-12-13': 1, '2026-12-14': 1 } };
  assert.equal(Core.streak(h, '2026-12-14'), 3);
  delete h.logs['2026-12-13'];
  assert.equal(Core.streak(h, '2026-12-14'), 1);
});
