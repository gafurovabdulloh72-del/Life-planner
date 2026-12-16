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
  const calls = { getMe: [], setWebhook: [], deleteWebhook: [], sendMessage: [], downloadFile: [] };
  return {
    calls,
    async getMe(botToken) { calls.getMe.push(botToken); return opts.getMe || { ok: true, username: 'mening_botim', name: 'Mening Botim' }; },
    async setWebhook(botToken, url, secret) { calls.setWebhook.push({ botToken, url, secret }); return opts.setWebhook || { ok: true }; },
    async deleteWebhook(botToken) { calls.deleteWebhook.push(botToken); return { ok: true }; },
    async sendMessage(botToken, chatId, text) { calls.sendMessage.push({ botToken, chatId, text }); return { ok: true }; },
    async downloadFile(botToken, fileId) { calls.downloadFile.push({ botToken, fileId }); return opts.downloadFile || { ok: true, data: 'QUJD', mime: 'audio/ogg' }; }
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
function fakeAi(reply) {
  const calls = [];
  return {
    calls,
    async interpret(args) { calls.push(args); return reply; }
  };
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

test('webhook: AI odatni log_habit bilan belgilaydi', async () => {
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

  const ai = fakeAi({ ok: true, text: JSON.stringify({ actions: [{ type: 'log_habit', name: 'erta turish' }], reply: 'Zo‘r!' }) });
  const tg = fakeTg();
  await telegramBotWebhook({ db, headerSecret: freshBot.secret, tg, ai, body: { message: { chat: { id: 111 }, text: 'erta turdim' } } });
  const data = JSON.parse((await db.getData(uid)).data);
  const h = data.habits[0];
  // Webhook Asia/Tashkent kunini ishlatadi; sinov UTC'da ishlaganda Core.day()
  // bilan tungi yarimda mos kelmasligi mumkin — shuning uchun qaysidir kunga
  // belgilangani tekshiramiz (sana emas, amalning o'zi muhim).
  const logged = Object.values(h.logs || {}).reduce((a, v) => a + (v || 0), 0);
  assert.ok(logged >= 1, 'odat belgilandi');
  assert.doesNotThrow(() => Core.validate(data));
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
