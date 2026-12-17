import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { openDb } from '../db.mjs';
import { register, runReminders } from '../handlers.mjs';

const require = createRequire(import.meta.url);
const Core = require('../../../app/src/ui/core.js');

const SECRET = 'test-secret-123';
const TODAY = '2026-06-15';
const MORNING = new Date('2026-06-15T08:30:00Z'); // tz:'UTC' => 08:30, dom 15
const EVENING = new Date('2026-06-15T21:30:00Z');

function fakeTg() {
  const sent = [];
  return { sent, async sendMessage(botToken, chatId, text) { sent.push({ botToken, chatId, text }); return { ok: true }; } };
}
function fakeAi(report = 'Zo‘r kun bo‘ldi!') {
  return { async interpret() { return { ok: true, text: JSON.stringify({ reply: 'ok', report }) }; } };
}

async function setup(mut = (d) => {}) {
  const db = await openDb({ file: ':memory:' });
  await register({ db, body: { email: 'a@b.com', password: 'Parol12345', name: 'Abdulloh' }, secret: SECRET });
  const user = await db.getUserByEmail('a@b.com');
  await db.saveBot({ userId: user.id, botToken: 'TOK', botUsername: 'bot', secret: 's1' });
  await db.setBotChat(user.id, '555');
  const data = Core.blank();
  data.settings.onboarded = true;
  data.tasks = [
    { id: Core.uid(), title: 'Hisobot yozish', date: TODAY },
    { id: Core.uid(), title: 'Yig‘ilish', date: TODAY, time: '10:00' }
  ];
  data.recurring = [{ id: Core.uid(), title: 'Internet', type: 'expense', amount: 120000, dayOfMonth: 15 }];
  data.habits = [{ id: Core.uid(), title: 'Yugurish', target: 1, start: '2020-01-01', weekdays: [0, 1, 2, 3, 4, 5, 6], logs: {} }];
  data.daily[TODAY] = { plan: [{ id: 'blk1', start: '08:00', title: 'Chuqur ish', done: false, kind: 'focus' }] };
  mut(data);
  Core.validate(data);
  await db.saveData(user.id, JSON.stringify(data));
  return { db, user };
}

test('ertalab: vazifa + to‘lov + uchrashuv + kun rejasi bitta xabarda', async () => {
  const { db } = await setup();
  const tg = fakeTg();
  const r = await runReminders({ db, tg, ai: null, at: MORNING, tz: 'UTC' });
  assert.equal(r.sent, 1);
  const txt = tg.sent[0].text;
  assert.match(txt, /Xayrli tong/);
  assert.match(txt, /Hisobot yozish/);
  assert.match(txt, /10:00 — Yig‘ilish/);
  assert.match(txt, /Internet/);
  assert.match(txt, /120 000 so‘m/);
  assert.match(txt, /kun rejangiz tayyor/);
  assert.equal(tg.sent[0].chatId, '555');
});

test('ertalab: byudjet va jamg‘arma ogohlantirishlari qo‘shiladi', async () => {
  const { db } = await setup((d) => {
    d.settings.monthlyBudget = 1000000;
    d.transactions = [{ id: Core.uid(), title: 'Xarid', type: 'expense', date: '2026-06-03', amount: 900000, category: 'Oziq-ovqat' }];
    d.savings = [{ id: Core.uid(), title: 'Safar', target: 1000000, current: 50000, date: '2026-06-20', createdAt: '2026-01-01T00:00:00.000Z' }];
  });
  const tg = fakeTg();
  const r = await runReminders({ db, tg, ai: null, at: MORNING, tz: 'UTC' });
  assert.equal(r.sent, 1);
  const txt = tg.sent[0].text;
  assert.match(txt, /Moliya ogohlantirishlari/);
  assert.match(txt, /Oylik byudjet tugayapti/);
  assert.match(txt, /Safar/);
});

test('takror yubormaydi: ikkinchi chaqiruv bo‘sh', async () => {
  const { db } = await setup();
  const tg = fakeTg();
  await runReminders({ db, tg, ai: null, at: MORNING, tz: 'UTC' });
  const r2 = await runReminders({ db, tg, ai: null, at: new Date('2026-06-15T08:45:00Z'), tz: 'UTC' });
  assert.equal(r2.sent, 0, 'allaqachon yuborilgan');
  assert.equal(tg.sent.length, 1);
});

test('kechqurun: bajarilmagan odat + AI hisobot', async () => {
  const { db, user } = await setup();
  await db.setBotAi(user.id, { apiKey: 'k-test', model: 'gemini-2.5-flash', provider: 'gemini' });
  // ertalabni oldindan yuborilgan deb belgilaymiz, faqat kechqurunni sinash uchun
  await db.setReminderState(user.id, { date: TODAY, sent: ['morning'] });
  const tg = fakeTg();
  const r = await runReminders({ db, tg, ai: fakeAi(), at: EVENING, tz: 'UTC' });
  assert.equal(r.sent, 1);
  const txt = tg.sent[0].text;
  assert.match(txt, /Kun yakuni/);
  assert.match(txt, /Yugurish/);        // bajarilmagan odat
  assert.match(txt, /Zo‘r kun bo‘ldi!/); // AI hisobot
});

test('kunduzgi check-in: 14:00 da "nima ulgurdingiz?" turtadi, standart ON', async () => {
  const { db } = await setup();
  const tg = fakeTg();
  const r = await runReminders({ db, tg, ai: null, at: new Date('2026-06-15T14:30:00Z'), tz: 'UTC' });
  assert.ok(r.sent >= 1);
  assert.ok(tg.sent.some(m => /nima ulgurdingiz/i.test(m.text)), 'kunduzgi check-in yuborildi');
});

test('kunduzgi check-in o‘chirilsa yuborilmaydi', async () => {
  const { db } = await setup((d) => { d.settings.reminders = { enabled: true, midday: false }; });
  const tg = fakeTg();
  await runReminders({ db, tg, ai: null, at: new Date('2026-06-15T14:30:00Z'), tz: 'UTC' });
  assert.equal(tg.sent.filter(m => /nima ulgurdingiz/i.test(m.text)).length, 0);
});

test('kunduzgi check-in takror yubormaydi', async () => {
  const { db } = await setup();
  const tg = fakeTg();
  await runReminders({ db, tg, ai: null, at: new Date('2026-06-15T14:05:00Z'), tz: 'UTC' });
  const before = tg.sent.filter(m => /nima ulgurdingiz/i.test(m.text)).length;
  await runReminders({ db, tg, ai: null, at: new Date('2026-06-15T15:00:00Z'), tz: 'UTC' });
  const after = tg.sent.filter(m => /nima ulgurdingiz/i.test(m.text)).length;
  assert.equal(before, 1);
  assert.equal(after, 1, 'ikkinchi chaqiruvda qayta yubormaydi');
});

test('kechqurun AI kalitsiz: shablon hisobot', async () => {
  const { db, user } = await setup();
  await db.setReminderState(user.id, { date: TODAY, sent: ['morning'] });
  const tg = fakeTg();
  const r = await runReminders({ db, tg, ai: null, at: EVENING, tz: 'UTC' });
  assert.equal(r.sent, 1);
  assert.match(tg.sent[0].text, /vazifa bajarildi/);
});

test('o‘chirilgan bo‘lsa hech nima yubormaydi', async () => {
  const { db } = await setup((d) => { d.settings.reminders.enabled = false; });
  const tg = fakeTg();
  const r = await runReminders({ db, tg, ai: null, at: MORNING, tz: 'UTC' });
  assert.equal(r.sent, 0);
  assert.equal(r.users, 0);
});

test('blok turtkisi: standart o‘chiq, yoqilsa 08:00 bloki turtadi', async () => {
  // standart: blocks=false -> blok turtkisi yo‘q (faqat ertalabki digest)
  const off = await setup();
  const tgOff = fakeTg();
  await runReminders({ db: off.db, tg: tgOff, ai: null, at: MORNING, tz: 'UTC' });
  assert.equal(tgOff.sent.filter(m => /vaqti keldi/.test(m.text)).length, 0);

  // yoqilgan: morning oldindan yuborilgan, 08:10 da 08:00 bloki turtadi
  const on = await setup((d) => { d.settings.reminders.blocks = true; });
  await on.db.setReminderState(on.user.id, { date: TODAY, sent: ['morning'] });
  const tgOn = fakeTg();
  const r = await runReminders({ db: on.db, tg: tgOn, ai: null, at: new Date('2026-06-15T08:10:00Z'), tz: 'UTC' });
  assert.equal(r.sent, 1);
  assert.match(tgOn.sent[0].text, /Fokus vaqti keldi: Chuqur ish/);
});

test('chat ulanmagan bot hisobga olinmaydi', async () => {
  const db = await openDb({ file: ':memory:' });
  await register({ db, body: { email: 'b@b.com', password: 'Parol12345' }, secret: SECRET });
  const user = await db.getUserByEmail('b@b.com');
  await db.saveBot({ userId: user.id, botToken: 'TOK', botUsername: 'bot', secret: 's2' }); // chat_id yo‘q
  const list = await db.listBotsWithChat();
  assert.equal(list.length, 0);
  const tg = fakeTg();
  const r = await runReminders({ db, tg, ai: null, at: MORNING, tz: 'UTC' });
  assert.equal(r.users, 0);
  assert.equal(tg.sent.length, 0);
});
