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

test('validate — buzuq recurringId rad etiladi', () => {
  const db = Core.blank();
  db.transactions.push({ id: 't1', title: 'Ijara', type: 'expense', amount: 1000, date: Core.day(), recurringId: 'bad id!' });
  assert.throws(() => Core.validate(db), /Takroriy to‘lov ID/);
  db.transactions[0].recurringId = 'r1';
  assert.doesNotThrow(() => Core.validate(db));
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

test('logs (Kunlik yozuv) validatsiyasi', () => {
  const db = Core.blank();
  assert.ok(Array.isArray(db.logs), 'blank() da logs bor');
  db.logs.push({ id: 'l1', title: 'Soat 8 da turdim', time: '08:00', date: '2026-12-17' });
  db.logs.push({ id: 'l2', title: 'Sport qildim', time: '07:30', date: '2026-12-17' });
  assert.doesNotThrow(() => Core.validate(db));
  // Sana shart
  db.logs.push({ id: 'l3', title: 'Sanasiz', time: '09:00' });
  assert.throws(() => Core.validate(db), /logs: sana/);
});

test('reminders: nudge/midday/middayTime/nudgeHours validatsiyasi', () => {
  const db = Core.blank();
  assert.equal(db.settings.reminders.nudge, true);
  assert.equal(db.settings.reminders.midday, true);
  assert.equal(db.settings.reminders.middayTime, '14:00');
  assert.doesNotThrow(() => Core.validate(db));
  db.settings.reminders.middayTime = '26:00';
  assert.throws(() => Core.validate(db), /Eslatma vaqti/);
  db.settings.reminders.middayTime = '14:00';
  db.settings.reminders.nudgeHours = 0;
  assert.throws(() => Core.validate(db), /Eslatma oralig/);
  db.settings.reminders.nudgeHours = 3;
  db.settings.reminders.nudge = 'yes';
  assert.throws(() => Core.validate(db), /Eslatma sozlamasi/);
});

test('daily.wake (uyg‘onish vaqti) validatsiyasi', () => {
  const db = Core.blank();
  db.daily['2026-12-17'] = { water: 0, sleep: 7, mood: 3, weight: 0, wake: '08:00' };
  assert.doesNotThrow(() => Core.validate(db));
  db.daily['2026-12-17'].wake = '25:99';
  assert.throws(() => Core.validate(db), /Uyg‘onish vaqti/);
  db.daily['2026-12-17'].wake = '';
  assert.doesNotThrow(() => Core.validate(db), 'bo‘sh wake ruxsat');
});

test('validate() eski fayldagi logs to‘plamini to‘ldiradi', () => {
  const db = Core.blank();
  delete db.logs; // logs'dan oldingi fayl
  const out = Core.validate(db);
  assert.ok(Array.isArray(out.logs) && out.logs.length === 0);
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

test('financeAlerts: oylik byudjet 80% va 100%', () => {
  const db = Core.blank();
  db.settings.monthlyBudget = 1000000;
  db.transactions.push({ id: 't1', title: 'A', type: 'expense', date: '2026-12-05', amount: 850000, category: 'Oziq-ovqat' });
  let a = Core.financeAlerts(db, '2026-12', '2026-12-10');
  let bud = a.find(x => x.kind === 'budget');
  assert.ok(bud && bud.level === 'warn' && bud.pct === 85);
  db.transactions.push({ id: 't2', title: 'B', type: 'expense', date: '2026-12-06', amount: 300000, category: 'Transport' });
  a = Core.financeAlerts(db, '2026-12', '2026-12-10');
  bud = a.find(x => x.kind === 'budget');
  assert.ok(bud && bud.level === 'danger' && bud.pct === 115);
});

test('financeAlerts: turkum byudjetidan oshish', () => {
  const db = Core.blank();
  db.settings.budgets = { 'Transport': 200000 };
  db.transactions.push({ id: 't1', title: 'Benzin', type: 'expense', date: '2026-12-03', amount: 250000, category: 'Transport' });
  const a = Core.financeAlerts(db, '2026-12', '2026-12-10');
  const cat = a.find(x => x.kind === 'category' && x.cat === 'Transport');
  assert.ok(cat && cat.level === 'danger');
});

test('financeAlerts: jamg‘arma rejadan orqada va muddat o‘tgan', () => {
  const db = Core.blank();
  db.savings.push({ id: 's1', title: 'Safar', target: 1000000, current: 100000, date: '2026-12-31', createdAt: '2026-01-01T00:00:00.000Z' });
  let a = Core.financeAlerts(db, '2026-12', '2026-12-15');
  const behind = a.find(x => x.kind === 'savings' && x.id === 's1');
  assert.ok(behind && behind.level === 'warn');
  db.savings.push({ id: 's2', title: 'Fond', target: 500000, current: 200000, date: '2026-12-01', createdAt: '2026-10-01T00:00:00.000Z' });
  a = Core.financeAlerts(db, '2026-12', '2026-12-15');
  const over = a.find(x => x.kind === 'savings' && x.id === 's2');
  assert.ok(over && over.level === 'danger');
});

test('financeAlerts: yaqinlashayotgan takroriy to‘lov (qo‘shilmagan)', () => {
  const db = Core.blank();
  db.recurring.push({ id: 'r1', title: 'Ijara', type: 'expense', amount: 500000, dayOfMonth: 18 });
  const a = Core.financeAlerts(db, '2026-12', '2026-12-15');
  const rec = a.find(x => x.kind === 'recurring' && x.id === 'r1');
  assert.ok(rec && rec.days === 3);
  // shu oyga qo'shilgan bo'lsa ogohlantirmaydi
  db.transactions.push({ id: 't1', title: 'Ijara', type: 'expense', date: '2026-12-18', amount: 500000, recurringId: 'r1' });
  assert.ok(!Core.financeAlerts(db, '2026-12', '2026-12-15').some(x => x.kind === 'recurring' && x.id === 'r1'));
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

test('sectionTips har bir bo‘lim uchun maslahat beradi', () => {
  const secs = ['today','tasks','calendar','projects','goals','habits','workouts','meals','health','books','transactions','journal','notes','contacts','review','focus'];
  assert.ok(Core.sectionTips && typeof Core.sectionTips === 'object');
  for (const s of secs) {
    assert.ok(Array.isArray(Core.sectionTips[s]) && Core.sectionTips[s].length >= 2, 'maslahat yo‘q: ' + s);
    for (const t of Core.sectionTips[s]) assert.ok(typeof t === 'string' && t.length > 10);
  }
});

test('reading plan: task.perDay raqam bo‘lmasa rad etadi', () => {
  const db = Core.blank();
  db.books.push({ id: 'b1', title: 'Kitob', total: 200, current: 0, status: 'reading', logs: [] });
  db.tasks.push({ id: 't1', title: 'O‘qish', date: '2026-12-16', repeat: 'daily', until: '2026-12-30', done: false, doneDates: [], bookId: 'b1', perDay: 15, category: 'personal' });
  Core.validate(db); // 15 — to‘g‘ri
  db.tasks[0].perDay = 'ko‘p';
  assert.throws(() => Core.validate(db), /Kunlik bet/);
});

test('reading plan: perDay bo‘yicha tugatish sanasi hisoblanadi', () => {
  // 100 bet qoldi, kuniga 10 bet → 10 kun → bugundan +9 kun
  const rem = 100, perDay = 10, today = '2026-12-16';
  const finish = Core.add(today, Math.max(0, Math.ceil(rem / perDay) - 1));
  assert.equal(finish, '2026-12-25');
});
