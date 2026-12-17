import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { openDb } from '../db.mjs';
import { register } from '../handlers.mjs';
import {
  telegramConnectBot, telegramBotStatus, telegramDisconnectBot, telegramBotWebhook,
  telegramSetAi, DEFAULT_AI_MODEL, DEFAULT_AI_MODELS
} from '../handlers.mjs';

// core.js — UMD modul; CommonJS sifatida yuklaymiz.
const require = createRequire(import.meta.url);
const Core = require('../../../app/src/ui/core.js');

const SECRET = 'test-secret-123';
const ORIGIN = 'https://lifeplanneruz.vercel.app';

async function freshDb() { return openDb({ file: ':memory:' }); }
async function newUser(db) {
  const r = await register({ db, body: { email: 'a@b.com', password: 'Parol12345', name: 'Abdulloh' }, secret: SECRET });
  return r.json.token;
}

/** Sinov uchun soxta Telegram mijozi — chaqiruvlarni yozib boradi. */
function fakeTg(opts = {}) {
  const calls = { getMe: [], setWebhook: [], deleteWebhook: [], sendMessage: [], downloadFile: [], answerCallbackQuery: [], editMessageText: [] };
  return {
    calls,
    async getMe(botToken) { calls.getMe.push(botToken); return opts.getMe || { ok: true, username: 'mening_botim', name: 'Mening Botim' }; },
    async setWebhook(botToken, url, secret) { calls.setWebhook.push({ botToken, url, secret }); return opts.setWebhook || { ok: true }; },
    async deleteWebhook(botToken) { calls.deleteWebhook.push(botToken); return { ok: true }; },
    async sendMessage(botToken, chatId, text, markup) { calls.sendMessage.push({ botToken, chatId, text, markup }); return { ok: true }; },
    async downloadFile(botToken, fileId) { calls.downloadFile.push({ botToken, fileId }); return opts.downloadFile || { ok: true, data: 'QUJD', mime: 'audio/ogg' }; },
    async answerCallbackQuery(botToken, callbackId, text) { calls.answerCallbackQuery.push({ botToken, callbackId, text }); return { ok: true }; },
    async editMessageText(botToken, chatId, messageId, text, markup) { calls.editMessageText.push({ botToken, chatId, messageId, text, markup }); return { ok: true }; }
  };
}

const GOOD_TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';

test('connect: token format tekshiriladi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const tg = fakeTg();
  const r = await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: 'yomon' }, tg, origin: ORIGIN });
  assert.equal(r.status, 400);
  assert.equal(r.json.field, 'botToken');
  assert.equal(tg.calls.getMe.length, 0, 'format xato bo‘lsa getMe chaqirilmaydi');
});

test('connect: getMe.ok=false bo‘lsa rad etiladi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const tg = fakeTg({ getMe: { ok: false } });
  const r = await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg, origin: ORIGIN });
  assert.equal(r.status, 400);
  assert.equal(r.json.field, 'botToken');
  assert.equal(tg.calls.setWebhook.length, 0, 'token ishlamasa webhook o‘rnatilmaydi');
});

test('connect: muvaffaqiyatli — bot saqlanadi, username qaytadi, setWebhook chaqiriladi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const tg = fakeTg();
  const r = await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg, origin: ORIGIN });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.username, 'mening_botim');
  assert.equal(tg.calls.setWebhook.length, 1);
  assert.equal(tg.calls.setWebhook[0].url, ORIGIN + '/api/telegram/webhook');
  assert.match(tg.calls.setWebhook[0].secret, /^[A-Za-z0-9_-]{1,256}$/);

  const status = await telegramBotStatus({ db, token, secret: SECRET });
  assert.equal(status.json.connected, true);
  assert.equal(status.json.username, 'mening_botim');
  assert.equal(status.json.active, false, 'hali chat yo‘q');
});

test('connect: setWebhook.ok=false bo‘lsa 502', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const tg = fakeTg({ setWebhook: { ok: false, description: 'bad url' } });
  const r = await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg, origin: ORIGIN });
  assert.equal(r.status, 502);
});

test('bot-status: ulanishdan oldin/keyin', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const s0 = await telegramBotStatus({ db, token, secret: SECRET });
  assert.equal(s0.json.connected, false);
  assert.equal(s0.json.active, false);

  await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg: fakeTg(), origin: ORIGIN });
  const s1 = await telegramBotStatus({ db, token, secret: SECRET });
  assert.equal(s1.json.connected, true);
});

test('webhook: noto‘g‘ri secret jimgina e’tiborsiz (200, send yo‘q)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg: fakeTg(), origin: ORIGIN });

  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: 'notogri', tg, body: { message: { chat: { id: 1 }, text: '/start' } } });
  assert.equal(r.status, 200);
  assert.equal(tg.calls.sendMessage.length, 0);
});

async function connectAndGetBot(db, token) {
  await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg: fakeTg(), origin: ORIGIN });
  return db.getBotByUser((await import('../auth.mjs')).verifyToken(token, SECRET).uid);
}

test('webhook: /start javob beradi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '/start' } } });
  assert.equal(r.status, 200);
  assert.equal(tg.calls.sendMessage.length, 1);
  assert.match(tg.calls.sendMessage[0].text, /Salom/);
});

test('webhook: "+ Sut olish" vazifa qo‘shadi va saqlangan ma‘lumot Core.validate dan o‘tadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '+ Sut olish' } } });
  assert.equal(r.status, 200);
  assert.match(tg.calls.sendMessage[0].text, /Qo‘shildi: Sut olish/);

  const row = await db.getData(bot.user_id);
  const data = JSON.parse(row.data);
  assert.equal(data.tasks.length, 1);
  assert.equal(data.tasks[0].title, 'Sut olish');
  // core.js validate dan o‘tishi shart.
  assert.doesNotThrow(() => Core.validate(data));
});

test('webhook: "bajar 1" vazifani bajarildi deb belgilaydi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '+ Sut olish' } } });
  const r = await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: 'bajar 1' } } });
  assert.equal(r.status, 200);
  assert.match(tg.calls.sendMessage.at(-1).text, /Bajarildi/);

  const data = JSON.parse((await db.getData(bot.user_id)).data);
  assert.equal(data.tasks[0].done, true);
  assert.doesNotThrow(() => Core.validate(data));
});

test('webhook: boshqa chat rad etiladi (shaxsiy bot)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  // Birinchi chat egasi sifatida bog'lanadi.
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '/start' } } });
  // Boshqa chat — rad.
  const r = await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 222 }, text: '/start' } } });
  assert.equal(r.status, 200);
  assert.match(tg.calls.sendMessage.at(-1).text, /shaxsiy bot/);
});

/** Sinov uchun soxta AI — oldindan berilgan javobni qaytaradi. */
function fakeAi(reply, opts = {}) {
  const calls = [];
  const transcribeCalls = [];
  const ai = {
    calls,
    transcribeCalls,
    async interpret(args) { calls.push(args); return reply; }
  };
  if (opts.transcribe !== undefined)
    ai.transcribe = async (args) => { transcribeCalls.push(args); return opts.transcribe; };
  return ai;
}

async function uidOf(token) { return (await import('../auth.mjs')).verifyToken(token, SECRET).uid; }

test('set-ai: bot ulanmagan bo‘lsa xato', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const r = await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-xxxxxxxxxx' } });
  assert.equal(r.status, 400);
});

test('set-ai: kalit saqlanadi va statusda ko‘rinadi, bo‘sh kalit o‘chiradi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await connectAndGetBot(db, token);
  const r = await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  assert.equal(r.status, 200);
  assert.equal(r.json.aiConnected, true);
  assert.equal(r.json.aiModel, DEFAULT_AI_MODEL);

  const st = await telegramBotStatus({ db, token, secret: SECRET });
  assert.equal(st.json.aiConnected, true);
  assert.equal(st.json.aiModel, DEFAULT_AI_MODEL);

  const clr = await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: '' } });
  assert.equal(clr.json.aiConnected, false);
  const st2 = await telegramBotStatus({ db, token, secret: SECRET });
  assert.equal(st2.json.aiConnected, false);
});

test('webhook: AI yoqilmagan bo‘lsa tanilmagan matn → "Tushunmadim"', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: bot.secret, tg, ai: fakeAi({ ok: true, text: '{}' }), body: { message: { chat: { id: 111 }, text: 'erta turdim' } } });
  assert.equal(r.status, 200);
  // AI kaliti yo‘q — interpret chaqirilmaydi, "Tushunmadim" qaytadi.
  assert.match(tg.calls.sendMessage.at(-1).text, /Tushunmadim/);
});

test('webhook: AI erkin matnni vazifaga aylantiradi va saqlangani Core.validate dan o‘tadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));

  const ai = fakeAi({ ok: true, text: JSON.stringify({
    actions: [{ type: 'add_task', title: 'Onamga qo‘ng‘iroq qilish' }, { type: 'set_water', cups: 3 }],
    reply: 'Bo‘ldi!'
  }) });
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: '3 stakan suv ichdim va onamga qo‘ng‘iroq qilishim kerak' } } });
  assert.equal(r.status, 200);
  assert.equal(ai.calls.length, 1, 'AI interpret chaqirildi');
  assert.match(tg.calls.sendMessage.at(-1).text, /Vazifa qo‘shildi|Suv/);

  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.tasks.length, 1);
  assert.equal(data.tasks[0].title, 'Onamga qo‘ng‘iroq qilish');
  assert.equal(data.daily[Object.keys(data.daily)[0]].water, 3);
  assert.doesNotThrow(() => Core.validate(data));
});

test('webhook: AI xatosi foydalanuvchiga ko‘rsatiladi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai: fakeAi({ ok: false, error: 'invalid key' }), body: { message: { chat: { id: 111 }, text: 'erta turdim' } } });
  assert.equal(r.status, 200);
  assert.match(tg.calls.sendMessage.at(-1).text, /AI xatosi/);
});

test('webhook: MAVJUD "odat" aniq aytilsa log_habit bilan belgilanadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const uid = await uidOf(token);
  // "Erta turish" odatini qo‘yamiz.
  const blank = Core.blank(); blank.settings.onboarded = true;
  blank.habits.push({ id: Core.uid(), title: 'Erta turish', category: 'health', target: 1, logs: {}, start: Core.day(), weekdays: [0, 1, 2, 3, 4, 5, 6] });
  await db.saveData(uid, JSON.stringify(blank));
  const freshBot = await db.getBotByUser(uid);

  // Foydalanuvchi aniq "odatimni" deganda — mavjud odat belgilanadi.
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'log_habit', name: 'erta turish' }], reply: 'Zo‘r!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'erta turish odatimni bajardim' } } });
  const data = JSON.parse((await db.getData(uid)).data);
  const h = data.habits[0];
  const logged = Object.values(h.logs || {}).reduce((a, v) => a + (v || 0), 0);
  assert.ok(logged >= 1, 'odat belgilandi');
  assert.doesNotThrow(() => Core.validate(data));
});

test('routing: "turdim" wake hodisasi MAVJUD odatni belgilamaydi (Kunlik yozuvga)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const uid = await uidOf(token);
  // Fantom "erta turish" odati bor bo‘lsa ham — "turdim" uni belgilamasin.
  const blank = Core.blank(); blank.settings.onboarded = true;
  blank.habits.push({ id: Core.uid(), title: 'Erta turish', category: 'health', target: 1, logs: {}, start: Core.day(), weekdays: [0, 1, 2, 3, 4, 5, 6] });
  await db.saveData(uid, JSON.stringify(blank));
  const freshBot = await db.getBotByUser(uid);
  // AI noto‘g‘ri log_habit tanlasa ham — odat BELGILANMAYDI, Kunlik yozuvga ketadi.
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'log_habit', name: 'erta turish' }], reply: 'Barakalla!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'soat 8 da turdim' } } });
  const data = JSON.parse((await db.getData(uid)).data);
  const logged = Object.values(data.habits[0].logs || {}).reduce((a, v) => a + (v || 0), 0);
  assert.equal(logged, 0, 'odat belgilanmaydi');
  assert.equal(data.logs.length, 1, 'Kunlik yozuvga qo‘shildi');
  assert.doesNotThrow(() => Core.validate(data));
});

test('routing: set_wake + noto‘g‘ri log_habit birga kelsa — faqat set_wake (dublikat olib tashlanadi)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const uid = await uidOf(token);
  const blank = Core.blank(); blank.settings.onboarded = true;
  blank.habits.push({ id: Core.uid(), title: 'Erta turish', category: 'health', target: 1, logs: {}, start: Core.day(), weekdays: [0, 1, 2, 3, 4, 5, 6] });
  await db.saveData(uid, JSON.stringify(blank));
  const freshBot = await db.getBotByUser(uid);
  // Skrinshotdagi holat: set_wake 08:00 + log_habit "erta turish" birga.
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'set_wake', time: '08:00' }, { type: 'log_habit', name: 'erta turish' }], reply: 'Xayrli tong!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'soat sakkizda turdim' } } });
  const data = JSON.parse((await db.getData(uid)).data);
  const today = Object.keys(data.daily)[0];
  assert.equal(data.daily[today].wake, '08:00', 'uyg‘onish vaqti yozildi');
  const logged = Object.values(data.habits[0].logs || {}).reduce((a, v) => a + (v || 0), 0);
  assert.equal(logged, 0, 'odat belgilanmaydi (dublikat)');
  assert.equal(data.logs.length, 0, 'Kunlik yozuvga ham tushmaydi');
  assert.doesNotThrow(() => Core.validate(data));
});

test('routing: "yugurdim" + noto‘g‘ri log_habit → faqat Sport (odat emas)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const uid = await uidOf(token);
  const blank = Core.blank(); blank.settings.onboarded = true;
  blank.habits.push({ id: Core.uid(), title: 'Sport', category: 'health', target: 1, logs: {}, start: Core.day(), weekdays: [0, 1, 2, 3, 4, 5, 6] });
  await db.saveData(uid, JSON.stringify(blank));
  const freshBot = await db.getBotByUser(uid);
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'add_workout', title: 'Yugurish', duration: 30, kind: 'Yugurish' }, { type: 'log_habit', name: 'sport' }], reply: 'Zo‘r!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: '30 minut yugurdim' } } });
  const data = JSON.parse((await db.getData(uid)).data);
  assert.equal(data.workouts.length, 1, 'Sport bo‘limiga yozildi');
  const logged = Object.values(data.habits[0].logs || {}).reduce((a, v) => a + (v || 0), 0);
  assert.equal(logged, 0, 'odat belgilanmaydi');
  assert.equal(data.logs.length, 0);
  assert.doesNotThrow(() => Core.validate(data));
});

test('/start: origin berilsa webhook qayta ro‘yxatdan o‘tadi (callback_query uchun)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, origin: ORIGIN, body: { message: { chat: { id: 111 }, text: '/start' } } });
  assert.equal(tg.calls.setWebhook.length, 1, '/start webhookни qayta o‘rnatadi');
  assert.equal(tg.calls.setWebhook[0].url, ORIGIN + '/api/telegram/webhook');
});

test('fix: bajarilgan ish odat yaratmaydi — Kunlik yozuvga qo‘shiladi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  // Model log_habit tanlasa ham, mavjud odat yo'q — Kunlik yozuvga tushadi, odat yaratilmaydi.
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'log_habit', name: 'erta turish' }], reply: 'Barakalla, erta turibsiz!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'Soat 8 da turdim' } } });
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.habits.length, 0, 'yangi odat YARATILMAYDI');
  assert.equal(data.logs.length, 1, 'Kunlik yozuvga qo‘shildi');
  assert.match(data.logs[0].title, /erta turish/);
  assert.match(data.logs[0].time, /^([01]\d|2[0-3]):[0-5]\d$/, 'vaqt belgisi bor');
  const last = tg.calls.sendMessage.at(-1).text;
  assert.doesNotMatch(last, /topilmadi|⚠/, 'xato/ogohlantirish bo‘lmasligi kerak');
  assert.doesNotThrow(() => Core.validate(data));
});

test('routing: "8 da turdim" → set_wake (Uyqu), add_log emas', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'set_wake', time: '08:00' }], reply: 'Barakalla!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'soat 8 da turdim' } } });
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  const today = Object.keys(data.daily)[0];
  assert.equal(data.daily[today].wake, '08:00', 'uyg‘onish vaqti Uyqu bo‘limiga yozildi');
  assert.equal(data.logs.length, 0, 'Kunlik yozuvga tushmaydi');
  assert.equal(data.habits.length, 0, 'odat yaratilmaydi');
  assert.doesNotThrow(() => Core.validate(data));
});

test('routing: "30 minut yugurdim" → add_workout (Sport)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'add_workout', title: 'Yugurish', duration: 30, kind: 'Yugurish' }], reply: 'Zo‘r!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: '30 minut yugurdim' } } });
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.workouts.length, 1);
  assert.equal(data.workouts[0].duration, 30);
  assert.equal(data.workouts[0].done, true);
  assert.equal(data.logs.length, 0);
  assert.doesNotThrow(() => Core.validate(data));
});

test('routing: "tushlik qildim" → add_meal (Ovqatlanish)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'add_meal', title: 'Osh', mealType: 'Tushlik' }], reply: 'Yoqimli ishtaha!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'tushlikka osh yedim' } } });
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.meals.length, 1);
  assert.equal(data.meals[0].mealType, 'Tushlik');
  assert.equal(data.meals[0].eaten, true);
  assert.doesNotThrow(() => Core.validate(data));
});

test('add_log: bajarilgan ishni vaqt bilan Kunlik yozuvga yozadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'add_log', text: 'Sport qildim', time: '07:30' }], reply: 'Zo‘r!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'sport qildim' } } });
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.logs.length, 1);
  assert.equal(data.logs[0].title, 'Sport qildim');
  assert.equal(data.logs[0].time, '07:30');
  assert.equal(data.habits.length, 0, 'odat yaratilmaydi');
  assert.doesNotThrow(() => Core.validate(data));
});

test('log_habit: MAVJUD odat bo‘lsa — o‘sha odat belgilanadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  // Mavjud odat qo'shib qo'yamiz.
  const uid = freshBot.user_id;
  const base = Core.blank(); base.settings.onboarded = true;
  base.habits.push({ id: 'h1', title: 'erta turish', category: 'personal', target: 1, unit: 'marta', start: '2026-01-01', weekdays: [0, 1, 2, 3, 4, 5, 6], logs: {} });
  await db.saveData(uid, JSON.stringify(base));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'log_habit', name: 'erta turish' }], reply: 'Barakalla!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'erta turish odatimni bajardim' } } });
  const data = JSON.parse((await db.getData(uid)).data);
  assert.equal(data.habits.length, 1, 'yangi odat yaratilmaydi');
  const logged = Object.values(data.habits[0].logs || {}).reduce((a, v) => a + (v || 0), 0);
  assert.ok(logged >= 1, 'mavjud odat belgilandi');
  assert.equal(data.logs.length, 0, 'Kunlik yozuvga tushmaydi');
  assert.doesNotThrow(() => Core.validate(data));
});

test('fix: ochiq vazifa bo‘lmasa complete_task bajarilgan deb yoziladi — xato bermaydi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'complete_task', title: 'darsga bordim' }], reply: 'Zo‘r!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'darsga bordim' } } });
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.tasks.length, 1);
  assert.equal(data.tasks[0].done, true, 'bajarilgan deb yozildi');
  assert.doesNotMatch(tg.calls.sendMessage.at(-1).text, /topilmadi|⚠/);
  assert.doesNotThrow(() => Core.validate(data));
});

test('voice: ovoz avval matnga aylantiriladi, interpret matn bilan chaqiriladi, 🎤 ko‘rinadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'AIzaxxxxxxxxxx', provider: 'gemini' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi(
    { ok: true, text: JSON.stringify({ actions: [{ type: 'add_task', title: 'Non olish' }], reply: 'Qo‘shdim.' }) },
    { transcribe: { ok: true, text: 'non olishni qo‘sh' } }
  );
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, voice: { file_id: 'v1' } } } });
  assert.equal(ai.transcribeCalls.length, 1, 'transcribe chaqirildi');
  assert.equal(ai.calls.length, 1, 'interpret chaqirildi');
  assert.equal(ai.calls[0].audio, null, 'transkripsiyadan keyin audio emas, matn yuboriladi');
  assert.match(ai.calls[0].user, /non olishni qo‘sh/, 'transkript interpret kontekstida');
  const last = tg.calls.sendMessage.at(-1).text;
  assert.match(last, /^🎤/, 'eshitilgan matn ko‘rsatiladi');
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.ok(data.tasks.some((t) => t.title === 'Non olish'), 'ovozdan vazifa qo‘shildi');
  assert.doesNotThrow(() => Core.validate(data));
});

test('voice: transkripsiya bo‘sh bo‘lsa foydali javob (interpret chaqirilmaydi)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'AIzaxxxxxxxxxx', provider: 'gemini' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: '{}' }, { transcribe: { ok: true, text: '' } });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, voice: { file_id: 'v1' } } } });
  assert.equal(ai.calls.length, 0, 'bo‘sh transkriptda interpret chaqirilmaydi');
  assert.match(tg.calls.sendMessage.at(-1).text, /🎤|ajrata olmadim/);
});

test('callback: ✅ Bajardim vazifani done qiladi, tugma olib tashlanadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '+ Sut olish' } } });
  let data = JSON.parse((await db.getData(bot.user_id)).data);
  const taskId = data.tasks[0].id;
  const cbData = 't:done:' + taskId;
  const r = await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { callback_query: {
    id: 'cb1', data: cbData,
    message: { message_id: 5, chat: { id: 111 }, text: 'Bugun:', reply_markup: { inline_keyboard: [[{ text: '✅ Sut olish', callback_data: cbData }]] } }
  } } });
  assert.equal(r.status, 200);
  data = JSON.parse((await db.getData(bot.user_id)).data);
  assert.equal(data.tasks[0].done, true, 'vazifa done bo‘ldi');
  assert.equal(tg.calls.answerCallbackQuery.length, 1);
  assert.match(tg.calls.answerCallbackQuery[0].text, /Bajarildi/);
  assert.equal(tg.calls.editMessageText.length, 1);
  assert.equal(tg.calls.editMessageText[0].markup.inline_keyboard.length, 0, 'bosilgan qator olib tashlandi');
});

test('callback: 😴 Ertaga vazifani keyingi kunga ko‘chiradi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '+ Non olish' } } });
  let data = JSON.parse((await db.getData(bot.user_id)).data);
  const task = data.tasks[0];
  const origDate = task.date;
  const cbData = 't:snz:' + task.id;
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { callback_query: {
    id: 'cb2', data: cbData,
    message: { message_id: 6, chat: { id: 111 }, text: 'Bugun:', reply_markup: { inline_keyboard: [[{ text: '✅', callback_data: 't:done:' + task.id }, { text: '😴 Ertaga', callback_data: cbData }]] } }
  } } });
  data = JSON.parse((await db.getData(bot.user_id)).data);
  assert.notEqual(data.tasks[0].date, origDate, 'sana ertangi kunга ko‘chdi');
  assert.equal(data.tasks[0].done, false);
  assert.match(tg.calls.answerCallbackQuery.at(-1).text, /Ertaga/);
});

test('callback: begona chat e’tiborsiz — ma‘lumot o‘zgarmaydi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  // Egani 111 ga bog‘laymiz + vazifa.
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '+ Sut olish' } } });
  let data = JSON.parse((await db.getData(bot.user_id)).data);
  const taskId = data.tasks[0].id;
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { callback_query: {
    id: 'cb3', data: 't:done:' + taskId,
    message: { message_id: 7, chat: { id: 222 }, text: 'Bugun:', reply_markup: { inline_keyboard: [[{ text: '✅', callback_data: 't:done:' + taskId }]] } }
  } } });
  data = JSON.parse((await db.getData(bot.user_id)).data);
  assert.equal(data.tasks[0].done, false, 'begona chat o‘zgartira olmaydi');
  assert.equal(tg.calls.editMessageText.length, 0, 'begona chatga tahrir yo‘q');
});

test('bugun: ochiq vazifaga inline tugma qo‘shiladi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: '+ Sut olish' } } });
  await telegramBotWebhook({ db, headerSecret: bot.secret, tg, body: { message: { chat: { id: 111 }, text: 'bugun' } } });
  const last = tg.calls.sendMessage.at(-1);
  assert.ok(last.markup && Array.isArray(last.markup.inline_keyboard) && last.markup.inline_keyboard.length >= 1, 'inline tugma bor');
  const flat = last.markup.inline_keyboard.flat();
  assert.ok(flat.some((b) => /^t:done:/.test(b.callback_data)), '✅ Bajardim tugmasi bor');
});

test('webhook: buyruq so‘zi bilan boshlangan erkin matn ham AI ga boradi (shablon emas)', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  // "bugun" so‘zi bilan boshlanadi — ilgari shablon "Bugun uchun vazifa yo‘q" qaytar edi.
  const ai = fakeAi({ ok: true, text: JSON.stringify({
    actions: [{ type: 'add_expense', amount: 170000, title: 'Haftalik ovqat', category: 'Oziq-ovqat' }],
    reply: 'Yozib qo‘ydim, 170 000 so‘m ovqatga.'
  }) });
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'bugun 170.000 so‘mga 1 haftalik ovqat oldim' } } });
  assert.equal(r.status, 200);
  assert.equal(ai.calls.length, 1, 'buyruq so‘ziga qaramay AI chaqirildi');
  const last = tg.calls.sendMessage.at(-1).text;
  assert.doesNotMatch(last, /Bugun uchun vazifa yo‘q/);
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.transactions.length, 1);
  assert.equal(data.transactions[0].type, 'expense');
  assert.equal(data.transactions[0].amount, 170000);
  assert.doesNotThrow(() => Core.validate(data));
});

test('webhook: AI matndagi summani o‘zi ajratadi (add_expense amount: "15 ming")', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'sk-ant-abc1234567' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({
    actions: [{ type: 'add_expense', amount: '15 ming', title: 'Taksi', category: 'Transport' }],
    reply: 'Taksi — 15 000 so‘m.'
  }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'taksiga 15 ming berdim' } } });
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.transactions[0].amount, 15000);
  assert.doesNotThrow(() => Core.validate(data));
});

test('set-ai: provayder (gemini) saqlanadi va standart modeli qaytadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await connectAndGetBot(db, token);
  const r = await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'AIzaxxxxxxxxxx', provider: 'gemini' } });
  assert.equal(r.status, 200);
  assert.equal(r.json.aiProvider, 'gemini');
  assert.equal(r.json.aiModel, DEFAULT_AI_MODELS.gemini);
  const st = await telegramBotStatus({ db, token, secret: SECRET });
  assert.equal(st.json.aiProvider, 'gemini');
});

test('set-ai: noto‘g‘ri provayder claude ga tushadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await connectAndGetBot(db, token);
  const r = await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'key1234567', provider: 'xyz' } });
  assert.equal(r.json.aiProvider, 'claude');
});

test('webhook: provayder AI interpret ga uzatiladi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'AIzaxxxxxxxxxx', provider: 'gemini', model: 'gemini-2.5-flash' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [], reply: 'Salom' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'qalaysan' } } });
  assert.equal(ai.calls.length, 1);
  assert.equal(ai.calls[0].provider, 'gemini');
  assert.equal(ai.calls[0].model, 'gemini-2.5-flash');
});

test('webhook: ovozli xabar audio bilan AI ga boradi va amal qo‘llanadi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  await telegramSetAi({ db, token, secret: SECRET, body: { apiKey: 'AIzaxxxxxxxxxx', provider: 'gemini' } });
  const freshBot = await db.getBotByUser(await uidOf(token));
  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'set_water', cups: 2 }], reply: 'Yozdim' }) });
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, voice: { file_id: 'VOICE123', duration: 3 } } } });
  assert.equal(r.status, 200);
  assert.equal(tg.calls.downloadFile.length, 1, 'audio yuklab olindi');
  assert.ok(ai.calls[0].audio && ai.calls[0].audio.data, 'audio AI ga berildi');
  const data = JSON.parse((await db.getData(freshBot.user_id)).data);
  assert.equal(data.daily[Object.keys(data.daily)[0]].water, 2);
});

test('webhook: ovozli xabar, AI yo‘q bo‘lsa — yo‘riqnoma beradi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  const bot = await connectAndGetBot(db, token);
  const tg = fakeTg();
  const r = await telegramBotWebhook({ db, headerSecret: bot.secret, tg, ai: fakeAi({ ok: true, text: '{}' }), body: { message: { chat: { id: 111 }, voice: { file_id: 'V', duration: 2 } } } });
  assert.equal(r.status, 200);
  assert.match(tg.calls.sendMessage.at(-1).text, /ovozli|AI/i);
});

test('disconnect: qatorni o‘chiradi va webhook o‘chiradi', async () => {
  const db = await freshDb();
  const token = await newUser(db);
  await telegramConnectBot({ db, token, secret: SECRET, body: { botToken: GOOD_TOKEN }, tg: fakeTg(), origin: ORIGIN });
  const tg = fakeTg();
  const r = await telegramDisconnectBot({ db, token, secret: SECRET, tg });
  assert.equal(r.status, 200);
  assert.equal(tg.calls.deleteWebhook.length, 1);
  const s = await telegramBotStatus({ db, token, secret: SECRET });
  assert.equal(s.json.connected, false);
});
