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
// transcribe metodli AI (ovoz → matn → talqin yo'lini sinash uchun).
function fakeAiT(reply, transcribeResult) {
  return {
    calls: [], tCalls: [],
    async interpret(o) { this.calls.push(o); return typeof reply === 'function' ? reply(o) : reply; },
    async transcribe(o) { this.tCalls.push(o); return typeof transcribeResult === 'function' ? transcribeResult(o) : transcribeResult; }
  };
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

// ===== Aqlli kunlik rejalashtiruvchi (mode: plan / report) =====
test('reja: mode=plan AI javobini tozalab {plan} qaytaradi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const planJson = JSON.stringify({ reply: 'Mana kuningiz', plan: [
    { start: '09:00', end: '10:30', title: 'Chuqur ish', kind: 'focus', ref: 'Hisobot' },
    { start: '07:30', title: 'Yugurish', kind: 'habit' },
    { start: 'yomon', title: 'O‘tkazib yuboriladi', kind: 'task' },
    { start: '12:00', title: '', kind: 'meal' },
    { start: '13:00', title: 'Tushlik', kind: 'qalbaki' }
  ] });
  const ai = fakeAi({ ok: true, text: planJson });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'plan', message: 'rejalashtir' }, ai });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.ok(Array.isArray(r.json.plan));
  // 5 ta berilgan, 2 tasi noto‘g‘ri (yomon vaqt, bo‘sh nom) — 3 ta qoladi
  assert.equal(r.json.plan.length, 3);
  const focus = r.json.plan.find(b => b.title === 'Chuqur ish');
  assert.equal(focus.kind, 'focus');
  assert.equal(focus.end, '10:30');
  assert.equal(focus.ref, 'Hisobot');
  // noma'lum kind -> task
  assert.equal(r.json.plan.find(b => b.title === 'Tushlik').kind, 'task');
  // plan rejimida actions qaytarilmaydi
  assert.equal(r.json.actions, undefined);
});

test('reja: mode=plan bo‘sh reja ok:false', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ reply: 'yo‘q', plan: [] }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'plan', message: 'rejalashtir' }, ai });
  assert.equal(r.json.ok, false);
});

test('reja: mode=plan eng ko‘pi 20 blok', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const many = Array.from({ length: 40 }, (_, i) => ({ start: '08:' + String(i % 60).padStart(2, '0'), title: 'Blok ' + i, kind: 'task' }));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ reply: 'ok', plan: many }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'plan', message: 'ko‘p' }, ai });
  assert.equal(r.json.plan.length, 20);
});

test('hisobot: mode=report {report} qaytaradi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ reply: 'qisqa', report: 'Bugun kuningiz zo‘r o‘tdi.' }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'report', message: 'hisobot' }, ai });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.report, 'Bugun kuningiz zo‘r o‘tdi.');
});

test('hisobot: JSON bo‘lmasa ham xom matndan hisobot tuzadi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: 'Oddiy matn hisobot' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'report', message: 'hisobot' }, ai });
  assert.equal(r.json.ok, true);
  assert.match(r.json.report, /Oddiy matn/);
});

// ===== Har bo'limga AI maslahat (mode: advice) =====
test('maslahat: mode=advice {advice} qaytaradi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ advice: 'Zalga borish shart emas: uyda 10 daqiqa cho‘kish qiling.' }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'advice', section: 'workouts', sectionTitle: 'Sport', message: 'maslahat' }, ai });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.match(r.json.advice, /uyda/);
  assert.equal(r.json.advice, r.json.reply);
  // maslahat rejimida actions qaytarilmaydi
  assert.equal(r.json.actions, undefined);
});

test('maslahat: mode=advice JSON bo‘lmasa ham xom matndan maslahat beradi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: 'Tuxum, non, pishloq — arzon va to‘yimli.' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'advice', section: 'meals', sectionTitle: 'Ovqatlanish', message: 'maslahat' }, ai });
  assert.equal(r.json.ok, true);
  assert.match(r.json.advice, /Tuxum/);
});

test('maslahat: mode=advice bo‘sh javob ok:false', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: '   ' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'advice', section: 'today', message: 'maslahat' }, ai });
  assert.equal(r.json.ok, false);
});

// ===== Maqsadni bosqich va vazifalarga bo'lish (mode: breakdown) =====
test('bo‘lish: mode=breakdown milestones + tasks tozalanadi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const bd = JSON.stringify({
    reply: 'Maqsadingizni bosqichlarga bo‘ldim.',
    milestones: [{ title: 'Asos' }, { title: '' }, 'String bosqich', { title: 'Yakun' }],
    tasks: [
      { title: 'Har kuni 30 daqiqa o‘qish', date: '2026-12-20', repeat: 'daily', until: '2027-01-10', milestone: 'Asos', priority: 'high' },
      { title: 'Haftalik takrorlash', date: '2026-12-22', repeat: 'weekly' },
      { title: '', date: '2026-12-25' },
      { title: 'Noto‘g‘ri sana', date: 'kecha', repeat: 'oddiy', priority: 'juda' }
    ]
  });
  const ai = fakeAi({ ok: true, text: bd });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'breakdown', message: 'bo‘lib ber' }, ai });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  // bo'sh nomli bosqich tushib qoladi, string bosqich qoladi
  assert.equal(r.json.milestones.length, 3);
  assert.deepEqual(r.json.milestones.map(m => m.title), ['Asos', 'String bosqich', 'Yakun']);
  // bo'sh nomli vazifa tushadi -> 3 ta qoladi
  assert.equal(r.json.tasks.length, 3);
  const t1 = r.json.tasks.find(t => t.title === 'Har kuni 30 daqiqa o‘qish');
  assert.equal(t1.repeat, 'daily');
  assert.equal(t1.until, '2027-01-10');
  assert.equal(t1.milestone, 'Asos');
  assert.equal(t1.priority, 'high');
  // noto‘g‘ri sana/repeat/priority maydonlari tashlab yuboriladi (lekin vazifa qoladi)
  const t3 = r.json.tasks.find(t => t.title === 'Noto‘g‘ri sana');
  assert.equal(t3.date, undefined);
  assert.equal(t3.repeat, undefined);
  assert.equal(t3.priority, undefined);
  // breakdown rejimida actions qaytarilmaydi
  assert.equal(r.json.actions, undefined);
});

test('bo‘lish: bo‘sh natija ok:false', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ reply: 'yo‘q', milestones: [], tasks: [] }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'breakdown', message: 'bo‘l' }, ai });
  assert.equal(r.json.ok, false);
});

test('sxema: maqsadga bog‘langan vazifa (goalId) Core.validate dan o‘tadi', () => {
  const db = Core.blank();
  const today = Core.day();
  const gid = Core.uid();
  db.goals.push({ id: gid, title: 'Ingliz tilini o‘rganish', category: 'personal', target: 1, current: 0, unit: '', milestones: [{ title: 'Asos', done: false }], notes: '' });
  db.tasks.push({ id: Core.uid(), title: 'Har kuni o‘qish', date: today, repeat: 'daily', until: '', done: false, doneDates: [], goalId: gid, category: 'personal', priority: 'normal' });
  assert.doesNotThrow(() => Core.validate(db));
});

test('sxema: noto‘g‘ri goalId rad etiladi', () => {
  const db = Core.blank();
  db.tasks.push({ id: Core.uid(), title: 'X', date: Core.day(), done: false, goalId: 'yomon id!' });
  assert.throws(() => Core.validate(db), /Maqsad ID/);
});

// ===== Kundalik qoralama (mode: journal) =====
test('kundalik: mode=journal to‘rt maydonni qaytaradi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ wins: 'Vazifalarni tugatdim', body: 'Kun unumli o‘tdi.', gratitude: 'Oilam uchun', tomorrow: 'Erta turish' }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'journal', message: 'qoralama' }, ai });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.wins, 'Vazifalarni tugatdim');
  assert.equal(r.json.tomorrow, 'Erta turish');
});

test('kundalik: hamma maydon bo‘sh bo‘lsa ok:false', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ wins: '', body: '', gratitude: '', tomorrow: '' }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'journal', message: 'qoralama' }, ai });
  assert.equal(r.json.ok, false);
});

// ===== Oylik moliya tahlili (mode: finance) =====
test('moliya: mode=finance tahlil matnini qaytaradi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ reply: 'qisqa', review: 'Bu oy xarajat daromaddan ko’p. Oziq-ovqatga e’tibor bering.' }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'finance', message: 'tahlil' }, ai });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.match(r.json.review, /Oziq-ovqat/);
});

test('moliya: JSON bo‘lmasa ham xom matndan tahlil tuzadi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: 'Oddiy moliya matn' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'finance', message: 'tahlil' }, ai });
  assert.equal(r.json.ok, true);
  assert.match(r.json.review, /Oddiy moliya/);
});

// ===== Haftalik tahlil (mode: review) =====
test('tahlil: mode=review {review} qaytaradi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ reply: 'qisqa', review: 'Bu hafta vazifalar yaxshi ketdi. Keyingi hafta uyquga e’tibor bering.' }) });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'review', message: 'tahlil' }, ai });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.match(r.json.review, /uyquga/);
});

test('tahlil: JSON bo‘lmasa ham xom matndan tahlil tuzadi', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: 'Oddiy matn tahlil' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { mode: 'review', message: 'tahlil' }, ai });
  assert.equal(r.json.ok, true);
  assert.match(r.json.review, /Oddiy matn/);
});

test('sxema: loyihaga bog‘langan vazifa (projectId) Core.validate dan o‘tadi', () => {
  const db = Core.blank();
  const pid = Core.uid();
  db.projects.push({ id: pid, title: 'Sayt', status: 'active', milestones: [{ title: 'Dizayn', done: false }] });
  db.tasks.push({ id: Core.uid(), title: 'Dizayn tayyorlash', date: Core.day(), repeat: 'none', done: false, projectId: pid, category: 'work' });
  assert.doesNotThrow(() => Core.validate(db));
});

test('sxema: kitobga bog‘langan o‘qish vazifasi (bookId) Core.validate dan o‘tadi', () => {
  const db = Core.blank();
  const bid = Core.uid();
  db.books.push({ id: bid, title: 'Atomic Habits', total: 300, current: 0, status: 'reading', logs: [] });
  db.tasks.push({ id: Core.uid(), title: 'O‘qish: Atomic Habits (~20 bet/kun)', date: Core.day(), repeat: 'daily', until: Core.add(Core.day(), 15), done: false, doneDates: [], bookId: bid, category: 'personal' });
  assert.doesNotThrow(() => Core.validate(db));
});

test('sxema: haftalik tahlil (daily.weekReview) Core.validate dan o‘tadi', () => {
  const db = Core.blank();
  const ws = Core.week(Core.day());
  db.daily[ws] = { water: 0, sleep: 0, mood: 0, weight: 0, weekReview: 'Zo‘r hafta.', weekReviewAt: new Date().toISOString() };
  assert.doesNotThrow(() => Core.validate(db));
});

test('sxema: AI kun rejasi (daily.plan) Core.validate dan o‘tadi', () => {
  const db = Core.blank();
  const today = Core.day();
  const tid = Core.uid();
  db.tasks.push({ id: tid, title: 'Hisobot', date: today, time: '', category: 'work', priority: 'normal', repeat: 'none', done: false, doneDates: [], createdAt: new Date().toISOString() });
  db.daily[today] = { water: 0, sleep: 0, mood: 0, weight: 0,
    planAt: new Date().toISOString(),
    report: 'Kun yaxshi o‘tdi.',
    plan: [
      { id: Core.uid(), start: '09:00', end: '10:30', title: 'Chuqur ish', kind: 'focus', done: false },
      { id: Core.uid(), start: '11:00', title: 'Hisobot', kind: 'task', refType: 'task', refId: tid, done: true }
    ] };
  assert.doesNotThrow(() => Core.validate(db));
});

test('sxema: noto‘g‘ri reja bloki rad etiladi', () => {
  const db = Core.blank();
  const today = Core.day();
  db.daily[today] = { water: 0, sleep: 0, mood: 0, weight: 0,
    plan: [{ id: Core.uid(), start: '25:99', title: 'Yomon vaqt', kind: 'task', done: false }] };
  assert.throws(() => Core.validate(db));
});

// --- 1.0.15 BUG FIX: model JSON ichida ekranlanmagan yangi qator ---
test('yordamchi: "reply" ichidagi haqiqiy yangi qatorli JSON ham parse qilinadi (amal qaytadi)', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  // reply ichida HAQIQIY \n belgisi (ekranlanmagan) — eski parser bbuni null qilardi.
  const badJson = '{\n"reply": "Xarajat qo‘shildi.\nBugungi rejani boshlang!",\n"actions": [\n{"type":"add_expense","amount":52000,"title":"Xarajat","category":"Boshqa"}\n]\n}';
  const ai = fakeAi({ ok: true, text: badJson });
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: '52000 xarajat qo‘sh', section: 'transactions' }, ai });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.actions.length, 1, 'amal ajratilishi kerak');
  assert.equal(r.json.actions[0].type, 'add_expense');
  assert.equal(r.json.actions[0].amount, 52000);
  assert.ok(!/\{|\}/.test(r.json.reply), 'reply ichida xom JSON qavslari bo‘lmasin');
  assert.match(r.json.reply, /Bugungi rejani/);
});

test('yordamchi: xom JSON hech qachon reply sifatida ko‘rsatilmaydi (parse butunlay buzilsa ham)', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  // actions buzuq (tirnoqsiz) — JSON parse umuman bo‘lmaydi, lekin reply bor.
  const broken = '{"reply": "Tushundim, bajardim.", "actions": [ { type: add_expense } ] }';
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: 'xarajat', section: 'transactions' }, ai: fakeAi({ ok: true, text: broken }) });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.reply, 'Tushundim, bajardim.', 'reply regex orqali ajratiladi');
  assert.ok(!/"reply"|\[|\]/.test(r.json.reply), 'xom JSON ko‘rinmasligi kerak');
});

test('yordamchi: toza JSON avvalgidek ishlaydi (regressiya yo‘q)', async () => {
  const db = await freshDb();
  const token = await withKey(db);
  const ai = fakeAi({ ok: true, text: '{"reply":"Tayyor","actions":[{"type":"add_task","title":"Non olish"}]}' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { message: 'non', section: 'tasks' }, ai });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.reply, 'Tayyor');
  assert.equal(r.json.actions.length, 1);
});

/* ----------------------- Ovoz bilan boshqarish ------------------------- */
const B64 = Buffer.from('fake-opus-voice-bytes').toString('base64');

test('yordamchi: ovoz bo‘lsa matn bo‘sh bo‘lishi mumkin (400 emas) va audio AI\'ga uzatiladi', async () => {
  const db = await freshDb();
  const token = await withKey(db, 'gemini', 'gemini-2.5-flash');
  const ai = fakeAi({ ok: true, text: '{"reply":"Non olishni qo‘shdim.","actions":[{"type":"add_task","title":"Non olish"}]}' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { section: 'tasks', audio: { data: B64, mime: 'audio/webm' } }, ai });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.actions.length, 1);
  assert.ok(ai.calls[0].audio, 'audio interpret\'ga uzatildi');
  assert.equal(ai.calls[0].audio.data, B64);
});

test('yordamchi: Claude provayderi ovozni rad etadi (Gemini/OpenAI taklif qiladi)', async () => {
  const db = await freshDb();
  const token = await withKey(db, 'claude');
  const ai = fakeAi({ ok: true, text: '{}' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { audio: { data: B64, mime: 'audio/ogg' } }, ai });
  assert.equal(r.json.ok, false);
  assert.match(r.json.reply, /Gemini|OpenAI/);
  assert.equal(ai.calls.length, 0, 'AI chaqirilmasligi kerak');
});

test('yordamchi: yaroqsiz audio (juda katta) e\'tiborsiz qoldiriladi — bo‘sh xabar 400', async () => {
  const db = await freshDb();
  const token = await withKey(db, 'gemini');
  const big = 'A'.repeat(6_000_001);
  const r = await assistantChat({ db, token, secret: SECRET, body: { audio: { data: big, mime: 'audio/webm' } }, ai: fakeAi({ ok: true, text: '{}' }) });
  assert.equal(r.status, 400, 'katta audio tashlab yuboriladi, matn ham yo‘q → bo‘sh');
});

test('yordamchi: ovoz avval matnga aylanadi, interpret\'ga MATN uzatiladi, transcript qaytadi', async () => {
  const db = await freshDb();
  const token = await withKey(db, 'gemini', 'gemini-2.5-flash');
  const ai = fakeAiT(
    { ok: true, text: '{"reply":"Non olishni qo‘shdim.","actions":[{"type":"add_task","title":"Non olish"}]}' },
    { ok: true, text: 'ertaga non olishni vazifaga qo‘sh' }
  );
  const r = await assistantChat({ db, token, secret: SECRET, body: { section: 'tasks', audio: { data: B64, mime: 'audio/webm' } }, ai });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.actions.length, 1);
  assert.equal(r.json.transcript, 'ertaga non olishni vazifaga qo‘sh', 'eshitilgan matn qaytadi');
  assert.equal(ai.tCalls.length, 1, 'transcribe chaqirildi');
  assert.equal(ai.tCalls[0].lang, 'uz', 'o‘zbek tili belgisi uzatildi');
  assert.ok(!ai.calls[0].audio, 'interpret\'ga audio EMAS, matn uzatildi');
  assert.match(ai.calls[0].user, /ertaga non olishni/, 'transkripsiya matn sifatida uzatildi');
});

test('yordamchi: ovozdan matn chiqmasa — foydali ogohlantirish (xom JSON emas)', async () => {
  const db = await freshDb();
  const token = await withKey(db, 'gemini');
  const ai = fakeAiT({ ok: true, text: '{}' }, { ok: true, text: '   ' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { audio: { data: B64, mime: 'audio/webm' } }, ai });
  assert.equal(r.json.ok, false);
  assert.equal(ai.calls.length, 0, 'bo‘sh transkripsiyada interpret chaqirilmaydi');
  assert.match(r.json.reply, /mikrofon|sekinroq|yozib/i);
});

test('yordamchi: transkripsiya xatosida foydalanuvchiga tushunarli xabar', async () => {
  const db = await freshDb();
  const token = await withKey(db, 'openai', 'gpt-4o-mini');
  const ai = fakeAiT({ ok: true, text: '{}' }, { ok: false, error: 'HTTP 401' });
  const r = await assistantChat({ db, token, secret: SECRET, body: { audio: { data: B64, mime: 'audio/webm' } }, ai });
  assert.equal(r.json.ok, false);
  assert.match(r.json.reply, /aylantirib bo‘lmadi|kalit/i);
});
