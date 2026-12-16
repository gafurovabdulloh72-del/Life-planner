import test from 'node:test';
import assert from 'node:assert/strict';
import { Core } from '../src/store.js';
import { applyOp, applyAll, findByTitle } from '../src/ops.js';

const today = Core.day();
const fresh = () => Core.blank();
const valid = (db) => { Core.validate(db); return db; };

test('bo‘sh baza o‘zi validatsiyadan o‘tadi', () => { valid(fresh()); });

test('task.add — oddiy va takrorlanuvchi', () => {
  const db = fresh();
  applyOp(db, { kind: 'task.add', title: 'Hisobotni yuborish', date: today });
  applyOp(db, { kind: 'task.add', title: 'Ertalabki mashq', repeat: 'daily' });
  valid(db);
  assert.equal(db.tasks.length, 2);
  assert.equal(db.tasks[1].repeat, 'daily');
  assert.ok(Core.occurs(db.tasks[1], Core.add(today, 5)));
});

test('task.done — nomi taxminan mos kelsa ham topadi', () => {
  const db = fresh();
  applyOp(db, { kind: 'task.add', title: 'Hisobotni mijozga yuborish', date: today });
  const r = applyOp(db, { kind: 'task.done', match: 'hisobot', date: today });
  valid(db);
  assert.equal(db.tasks[0].done, true);
  assert.match(r.summary, /bajarildi/);
});

test('task.done — topilmasa tushunarli xato', () => {
  const db = fresh();
  assert.throws(() => applyOp(db, { kind: 'task.done', match: 'yo‘q narsa' }), /topilmadi/);
});

test('habit.log — odat bo‘lmasa yaratadi va belgilaydi', () => {
  const db = fresh();
  const r = applyOp(db, { kind: 'habit.log', match: 'Erta turish', at: '05:00', date: today });
  valid(db);
  assert.equal(db.habits.length, 1);
  assert.equal(db.habits[0].logs[today], 1);
  assert.match(db.daily[today].note, /05:00/);
  assert.match(r.summary, /yangi odat/);
});

test('habit.log — ketma-ket kunlar streakni oshiradi', () => {
  const db = fresh();
  for (let i = 4; i >= 0; i--) {
    applyOp(db, { kind: 'habit.log', match: 'Erta turish', date: Core.add(today, -i) });
  }
  valid(db);
  assert.equal(Core.streak(db.habits[0], today), 5);
});

test('habit.log — count 0 belgini olib tashlaydi', () => {
  const db = fresh();
  applyOp(db, { kind: 'habit.log', match: 'Suv ichish', date: today });
  applyOp(db, { kind: 'habit.log', match: 'Suv ichish', date: today, count: 0 });
  valid(db);
  assert.equal(db.habits[0].logs[today], undefined);
});

test('daily.set — qiymat qo‘yish va qo‘shish', () => {
  const db = fresh();
  applyOp(db, { kind: 'daily.set', sleep: 7.5, mood: 4, date: today });
  applyOp(db, { kind: 'daily.set', water: 2, mode: 'add', date: today });
  applyOp(db, { kind: 'daily.set', water: 3, mode: 'add', date: today });
  valid(db);
  assert.equal(db.daily[today].water, 5);
  assert.equal(db.daily[today].sleep, 7.5);
});

test('daily.set — chegaradan oshsa qisqartiradi', () => {
  const db = fresh();
  applyOp(db, { kind: 'daily.set', sleep: 99, date: today });
  valid(db);
  assert.equal(db.daily[today].sleep, 24);
});

test('transaction.add — xarajat va daromad', () => {
  const db = fresh();
  applyOp(db, { kind: 'transaction.add', type: 'expense', title: 'Non', amount: 12000, date: today });
  applyOp(db, { kind: 'transaction.add', type: 'income', title: 'Montaj puli', amount: 1500000, date: today });
  valid(db);
  const m = Core.monthStats(db, today.slice(0, 7));
  assert.equal(m.expense, 12000);
  assert.equal(m.income, 1500000);
});

test('transaction.add — summa yo‘q bo‘lsa xato', () => {
  const db = fresh();
  assert.throws(() => applyOp(db, { kind: 'transaction.add', type: 'expense', title: 'Non' }), /[Ss]umma/);
});

test('workout / meal / focus / journal yoziladi', () => {
  const db = fresh();
  applyOp(db, { kind: 'workout.add', title: 'Yugurish', duration: 40, date: today });
  applyOp(db, { kind: 'meal.add', title: 'Tuxum', calories: 180, mealType: 'nonushta', date: today });
  applyOp(db, { kind: 'focus.add', label: 'Montaj', minutes: 50, date: today });
  applyOp(db, { kind: 'journal.add', body: 'Yaxshi kun bo‘ldi', date: today });
  valid(db);
  const s = Core.dayStats(db, today);
  assert.equal(s.workouts, 40);
  assert.equal(s.focus, 50);
  assert.equal(db.journal.length, 1);
});

test('book.log — betlar qo‘shiladi, tugaganda status o‘zgaradi', () => {
  const db = fresh();
  db.books.push({ id: 'b1', title: 'Atomic Habits', total: 100, current: 90, status: 'reading', logs: [] });
  const r = applyOp(db, { kind: 'book.log', match: 'atomic', pages: 15, date: today });
  valid(db);
  assert.equal(db.books[0].current, 100);
  assert.equal(db.books[0].status, 'done');
  assert.match(r.summary, /tugatildi/);
});

test('goal.progress — qo‘shish rejimi', () => {
  const db = fresh();
  db.goals.push({ id: 'g1', title: 'Yiliga 24 kitob', target: 24, current: 5, milestones: [] });
  const r = applyOp(db, { kind: 'goal.progress', match: 'kitob', current: 1, mode: 'add' });
  valid(db);
  assert.equal(db.goals[0].current, 6);
  assert.match(r.summary, /6\/24/);
});

test('applyAll — bitta xato qolganini to‘xtatmaydi', () => {
  const db = fresh();
  const { done, failed } = applyAll(db, [
    { kind: 'task.add', title: 'Birinchi' },
    { kind: 'task.done', match: 'mavjud emas' },
    { kind: 'note.add', title: 'Ikkinchi' }
  ]);
  valid(db);
  assert.equal(done.length, 2);
  assert.equal(failed.length, 1);
});

test('noma’lum amal rad etiladi', () => {
  assert.throws(() => applyOp(fresh(), { kind: 'drop.database' }), /Noma’lum amal/);
});

test('prototype ifloslantirish urinishi o‘tmaydi', () => {
  const db = fresh();
  applyOp(db, { kind: 'note.add', title: 'x', body: 'y' });
  const poisoned = JSON.parse('{"schemaVersion":1,"__proto__":{"hacked":true}}');
  assert.throws(() => Core.validate(poisoned), /fayl kaliti|noto/);
});

test('findByTitle — aniq moslik taxminiydan ustun', () => {
  const list = [{ id: '1', title: 'Kitob o‘qish' }, { id: '2', title: 'Kitob' }];
  assert.equal(findByTitle(list, 'Kitob').id, '2');
});

test('bot qo‘shgan yozuvga manba belgisi qo‘yiladi', () => {
  const db = fresh();
  applyOp(db, { kind: 'task.add', title: 'Botdan' });
  applyOp(db, { kind: 'transaction.add', type: 'expense', title: 'Non', amount: 5000, date: today });
  applyOp(db, { kind: 'habit.log', match: 'Yangi odat', date: today });
  valid(db);
  assert.equal(db.tasks[0].source, 'telegram');
  assert.ok(db.tasks[0].createdAt);
  assert.equal(db.transactions[0].source, 'telegram');
  assert.equal(db.habits[0].source, 'telegram', 'avtomatik yaratilgan odat ham belgilanadi');
});

test('mavjud yozuv o‘zgartirilsa manba o‘zgarmaydi', () => {
  const db = fresh();
  db.tasks.push({ id: 'q1', title: 'Qo‘lda yozilgan', date: today, done: false });
  applyOp(db, { kind: 'task.done', match: 'qo‘lda', date: today });
  valid(db);
  assert.equal(db.tasks[0].source, undefined, 'ilovada yaratilgan yozuv o‘z holicha qoladi');
  assert.equal(db.tasks[0].done, true);
});

test('today param — kiritilgan "bugun" sana sifatida ishlatiladi (vaqt mintaqasi)', () => {
  const db = fresh();
  const tz = '2026-07-01'; // host emas, berilgan sana
  applyAll(db, [{ kind: 'workout.add', title: 'Yugurish', duration: 30 }], { today: tz });
  assert.equal(db.workouts[0].date, tz, 'default sana berilgan "today" bo‘lishi kerak');
  applyAll(db, [{ kind: 'habit.log', match: 'Suv ichish' }], { today: tz });
  assert.ok(db.habits[0].logs[tz] >= 1, 'odat berilgan kunga yozilishi kerak');
});

test('today param — op.date berilsa u ustun (today e’tiborsiz)', () => {
  const db = fresh();
  applyAll(db, [{ kind: 'workout.add', title: 'Suzish', duration: 20, date: '2026-07-05' }], { today: '2026-07-01' });
  assert.equal(db.workouts[0].date, '2026-07-05');
});
