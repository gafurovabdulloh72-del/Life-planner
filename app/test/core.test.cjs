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

// ===== 1.0.10 — chuqurlashtirilgan bo'limlar =====
test('validate() eski fayldagi yetishmagan to‘plamlarni to‘ldiradi', () => {
  const db = Core.blank();
  delete db.savings; delete db.debts; delete db.recurring; // eski 1.0.9 fayl
  const out = Core.validate(db);
  assert.ok(Array.isArray(out.savings) && out.savings.length === 0);
  assert.ok(Array.isArray(out.debts));
  assert.ok(Array.isArray(out.recurring));
});

test('savings/debts/recurring validatsiyasi', () => {
  const db = Core.blank();
  db.savings.push({ id: 's1', title: 'Safar', target: 1000000, current: 250000 });
  db.debts.push({ id: 'd1', title: 'Aka', direction: 'owe', amount: 500000, settled: false });
  db.recurring.push({ id: 'r1', title: 'Ijara', type: 'expense', amount: 3000000, dayOfMonth: 5, category: 'Uy' });
  Core.validate(db);
  // noto'g'ri yo'nalish rad etiladi
  const bad = Core.blank();
  bad.debts.push({ id: 'x', title: 'X', direction: 'teskari', amount: 100 });
  assert.throws(() => Core.validate(bad));
  // dayOfMonth 1-31 oralig'ida
  const bad2 = Core.blank();
  bad2.recurring.push({ id: 'y', title: 'Y', type: 'expense', amount: 100, dayOfMonth: 40 });
  assert.throws(() => Core.validate(bad2));
});

test('budgetStatus byudjet va sarfni hisoblaydi', () => {
  const db = Core.blank();
  db.settings.monthlyBudget = 2000000;
  db.settings.budgets = { 'Oziq-ovqat': 1000000 };
  db.transactions.push({ id: 't1', title: 'Non', type: 'expense', date: '2026-12-10', amount: 1200000, category: 'Oziq-ovqat' });
  const b = Core.budgetStatus(db, '2026-12');
  assert.equal(b.monthlyBudget, 2000000);
  assert.equal(b.expense, 1200000);
  assert.equal(b.remaining, 800000);
  assert.equal(b.byCat['Oziq-ovqat'].spent, 1200000);
  assert.ok(b.byCat['Oziq-ovqat'].spent > b.byCat['Oziq-ovqat'].budget); // byudjetdan oshdi
});

test('monthList oxirgi N oyni to‘g‘ri beradi', () => {
  assert.deepEqual(Core.monthList('2026-03', 4), ['2025-12', '2026-01', '2026-02', '2026-03']);
  assert.equal(Core.monthAdd('2026-01', -1), '2025-12');
});

test('savingsTotal yig‘indini qaytaradi', () => {
  const db = Core.blank();
  db.savings.push({ id: 's1', title: 'A', target: 1000, current: 300 });
  db.savings.push({ id: 's2', title: 'B', target: 2000, current: 500 });
  const t = Core.savingsTotal(db);
  assert.equal(t.saved, 800);
  assert.equal(t.target, 3000);
});
