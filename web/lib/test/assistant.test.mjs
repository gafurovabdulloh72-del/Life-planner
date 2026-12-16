import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { openDb } from '../db.mjs';
import { register, telegramConnectBot, telegramSetAi, assistantChat, ASSISTANT_ACTION_TYPES } from '../handlers.mjs';

const require = createRequire(import.meta.url);
const Core = require('../../../app/src/ui/core.js');

const SECRET = 'test-secret-123';
const ORIGIN = 'https://lifeplanneruz.vercel.app';
const GOOD_TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';

async function freshDb() { return openDb({ file: ':memory:' }); }
async function newUser(db) {
  const r = await register({ db, body: { email: 'a@b.com', password: 'Parol12345', name: 'Abdulloh' }, secret: SECRET });
  return r.json.token;
}
function fakeTg() {
  return {
    async getMe() { return { ok: true, username: 'mening_botim', name: 'Bot' }; },
    async setWebhook() { return { ok: true }; },
    async deleteWebhook() { return { ok: true }; }
  };
}
/** Soxta AI — oxirgi chaqiruvni yozadi, oldindan berilgan javobni qaytaradi. */
function fakeAi(reply) {
  return { calls: [], async interpret(o) { this.calls.push(o); return typeof reply === 'function' ? reply(o) : reply; } };
}
async function withKey(db, provider = 'claude', model = '') {
  const token = await newUser(db);
  await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg: fakeTg(), origin: ORIGIN });
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-xxxxxxxxxx', model, provider } });
  return token;
}

test('yordamchi: tizimga kirmaganlar 401', async () => {
  const db = await freshDb();
  const r = await assistantChat({ db, token: 'yomon', secret: SECRET, body: { message: 'salom' }, ai: fakeAi({ ok: true, text: '{}' }) });
  assert.equal(r.status, 401);
});

test('yordamchi: AI kaliti yo‘q bo‘lsa needsKey qaytadi (bot ulangan, kalit yo‘q)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg: fakeTg(), origin: ORIGIN });
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: 'salom' }, ai: fakeAi({ ok: true, text: '{}' }) });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, false);
  assert.equal(r.json.needsKey, true);
  assert.match(r.json.reply, /kalit/i);
});

test('yordamchi: bo‘sh xabar 400', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: '   ' }, ai: fakeAi({ ok: true, text: '{}' }) });
  assert.equal(r.status, 400);
});

test('yordamchi: bo‘lim nomi va kontekst AI ga uzatiladi', async () => {
  const db = await freshDb();
  const token = await withKey(db, 'gemini', 'gemini-2.5-flash');
  const ai = fakeAi({ ok: true, text: '{"reply":"Mayli","actions":[]}' });
  await assistantChat({ db, token, secret: SECRET, body: {
    message: 'xarajatlarimni tahlil qil', section: 'transactions', sectionTitle: 'Moliya',
    context: 'Xarajat: 500 000 so‘m', history: [{ role: 'user', text: 'salom' }, { role: 'ai', text: 'Assalom' }]
  }, ai });
  assert.equal(ai.calls.length, 1);
  const call = ai.calls[0];
  assert.equal(call.provider, 'gemini');
  assert.equal(call.model, 'gemini-2.5-flash');
  assert.match(call.system, /Moliya/);
  assert.match(call.user, /xarajatlarimni tahlil qil/);
  assert.match(call.user, /500 000/);
  assert.match(call.user, /Assalom/); // suhbat tarixi
});

test('yordamchi: JSON {reply,actions} qaytsa — tozalangan amallar qaytadi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: 'Mana javob: {"reply":"Qo‘shdim","actions":[{"type":"add_task","title":"Non olish"},{"type":"BUZUQ","x":1},{"type":"add_expense","amount":15000,"title":"Taksi"}]}' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: 'non olishni qo‘sh', section: 'tasks' }, ai });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.reply, 'Qo‘shdim');
  assert.equal(r.json.actions.length, 2, 'noma’lum amal turi olib tashlanadi');
  assert.deepEqual(r.json.actions.map(a => a.type), ['add_task', 'add_expense']);
  assert.equal(r.json.actions[1].amount, 15000);
});

test('yordamchi: JSON bo‘lmasa — matn reply sifatida, amallar bo‘sh', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: 'Bu shunchaki maslahat matni.' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: 'maslahat ber' }, ai });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.reply, 'Bu shunchaki maslahat matni.');
  assert.deepEqual(r.json.actions, []);
});

test('yordamchi: AI xatosi bo‘lsa ok:false va tushunarli reply', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: 'salom' }, ai: fakeAi({ ok: false, error: 'HTTP 401' }) });
  assert.equal(r.json.ok, false);
  assert.match(r.json.reply, /AI xatosi/);
});

test('yordamchi: amallar soni 8 tagacha cheklanadi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const many = Array.from({ length: 20 }, (_, i) => ({ type: 'add_task', title: 'T' + i }));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ reply: 'ok', actions: many }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: 'ko‘p' }, ai });
  assert.equal(r.json.actions.length, 8);
});

// Mijoz (ilova) tomoni amallarni qo'llaganda hosil bo'ladigan yozuvlar Core.validate'dan o'tishi SHART.
test('sxema: yordamchi hosil qiladigan yozuvlar Core.validate dan o‘tadi', () => {
  const db = Core.blank();
  const today = Core.day();
  const iso = new Date().toISOString();
  db.tasks.push({ id: Core.uid(), title: 'Vazifa', date: today, time: '', category: 'personal', priority: 'normal', repeat: 'none', done: false, doneDates: [], createdAt: iso });
  db.transactions.push({ id: Core.uid(), title: 'Taksi', type: 'expense', amount: 15000, date: today, category: 'Transport', createdAt: iso });
  db.notes.push({ id: Core.uid(), title: 'Fikr', body: 'Fikr matni', category: 'G‘oya', createdAt: iso });
  db.workouts.push({ id: Core.uid(), title: 'Yugurish', date: today, time: '', kind: 'Yugurish', duration: 30, done: true, createdAt: iso });
  db.meals.push({ id: Core.uid(), title: 'Tushlik', date: today, time: '', mealType: 'Tushlik', eaten: true, calories: 500, protein: 30, createdAt: iso });
  db.goals.push({ id: Core.uid(), title: 'Maqsad', category: 'personal', target: 10, current: 0, unit: 'kg', milestones: [], createdAt: iso });
  db.books.push({ id: Core.uid(), title: 'Kitob', author: 'Muallif', status: 'planned', total: 200, current: 0, logs: [], createdAt: iso });
  db.projects.push({ id: Core.uid(), title: 'Loyiha', client: '', status: 'active', priority: 'normal', milestones: [], createdAt: iso });
  db.contacts.push({ id: Core.uid(), title: 'Do‘st', relation: 'Do‘st', phone: '', createdAt: iso });
  db.daily[today] = { water: 3, sleep: 7, mood: 4, weight: 70 };
  db.focus = { running: false, duration: 25, remaining: 25 * 60, endAt: null, label: 'Ish' };
  assert.doesNotThrow(() => Core.validate(db));
});

test('whitelist: barcha reklama qilingan amal turlari ro‘yxatda', () => {
  for (const t of ['add_task', 'complete_task', 'add_expense', 'add_income', 'add_note', 'log_habit',
    'set_water', 'add_water', 'set_sleep', 'set_weight', 'set_mood', 'add_workout', 'add_meal',
    'add_goal', 'add_book', 'add_project', 'add_contact', 'start_focus'])
    assert.ok(ASSISTANT_ACTION_TYPES.includes(t), t + ' ro‘yxatda bo‘lishi kerak');
});
