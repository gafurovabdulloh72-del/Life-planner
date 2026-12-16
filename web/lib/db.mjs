/**
 * Ma'lumotlar bazasi qatlami — bitta interfeys, ikki implementatsiya:
 *  - sqlite  (node:sqlite): lokal ishlab chiqish va testlar uchun
 *  - postgres (@neondatabase/serverless): Vercel'dagi prod uchun
 *
 * DATABASE_URL o'rnatilgan bo'lsa Postgres, aks holda sqlite fayli ishlatiladi.
 */
import crypto from 'node:crypto';

const now = () => new Date().toISOString();
const plusMinutes = (m) => new Date(Date.now() + m * 60000).toISOString();

/* --------------------------- SQLite (lokal) ------------------------------ */
async function sqliteDb(file) {
  // Dinamik import — node:sqlite eksperimental, faqat kerak bo'lganda yuklanadi.
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT,
      password_hash TEXT NOT NULL, created_at TEXT NOT NULL,
      token_version INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS app_data (
      user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS telegram_links (
      chat_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS telegram_link_codes (
      code TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS telegram_bots (
      user_id TEXT PRIMARY KEY, bot_token TEXT NOT NULL, bot_username TEXT,
      secret TEXT NOT NULL, chat_id TEXT, created_at TEXT NOT NULL,
      ai_api_key TEXT, ai_model TEXT, ai_provider TEXT
    );
    CREATE TABLE IF NOT EXISTS telegram_reminders (
      user_id TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at TEXT NOT NULL
    );
  `);
  // Eski bazalarga ustunlarni qo'shish (bo'lmasa).
  try { db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0'); } catch {}
  try { db.exec('ALTER TABLE telegram_bots ADD COLUMN ai_api_key TEXT'); } catch {}
  try { db.exec('ALTER TABLE telegram_bots ADD COLUMN ai_model TEXT'); } catch {}
  try { db.exec('ALTER TABLE telegram_bots ADD COLUMN ai_provider TEXT'); } catch {}
  return {
    kind: 'sqlite',
    async createUser({ email, name, passwordHash }) {
      const id = crypto.randomUUID(), at = now();
      db.prepare('INSERT INTO users (id,email,name,password_hash,created_at,token_version) VALUES (?,?,?,?,?,0)')
        .run(id, email, name || '', passwordHash, at);
      return { id, email, name: name || '', createdAt: at, token_version: 0 };
    },
    async getUserByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE email=?').get(email) || null;
    },
    async getUserById(id) {
      return db.prepare('SELECT * FROM users WHERE id=?').get(id) || null;
    },
    async updatePassword(userId, passwordHash) {
      // Parol o'zgarsa — token_version oshadi, eski sessiyalar kuchdan qoladi.
      db.prepare('UPDATE users SET password_hash=?, token_version=token_version+1 WHERE id=?')
        .run(passwordHash, userId);
    },
    async bumpTokenVersion(userId) {
      db.prepare('UPDATE users SET token_version=token_version+1 WHERE id=?').run(userId);
    },
    async saveData(userId, dataJson) {
      const at = now();
      db.prepare(`INSERT INTO app_data (user_id,data,updated_at) VALUES (?,?,?)
                  ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at`)
        .run(userId, dataJson, at);
      return { updatedAt: at };
    },
    async getData(userId) {
      const row = db.prepare('SELECT data,updated_at FROM app_data WHERE user_id=?').get(userId);
      return row ? { data: row.data, updatedAt: row.updated_at } : null;
    },
    async listUsers() {
      return db.prepare(`
        SELECT u.id,u.email,u.name,u.created_at,
               (SELECT updated_at FROM app_data a WHERE a.user_id=u.id) AS data_updated_at
        FROM users u ORDER BY u.created_at DESC`).all();
    },
    /* --- Telegramni ulash --- */
    async createLinkCode(userId, { code, ttlMinutes = 15 } = {}) {
      const c = code || crypto.randomInt(0, 1e6).toString().padStart(6, '0');
      const exp = plusMinutes(ttlMinutes);
      db.prepare('DELETE FROM telegram_link_codes WHERE user_id=?').run(userId);
      db.prepare('INSERT INTO telegram_link_codes (code,user_id,expires_at) VALUES (?,?,?)')
        .run(c, userId, exp);
      return { code: c, expiresAt: exp };
    },
    async consumeLinkCode(code) {
      const row = db.prepare('SELECT user_id,expires_at FROM telegram_link_codes WHERE code=?').get(code);
      if (!row) return null;
      db.prepare('DELETE FROM telegram_link_codes WHERE code=?').run(code);
      if (row.expires_at < now()) return null;
      return row.user_id;
    },
    async linkChat(chatId, userId) {
      db.prepare(`INSERT INTO telegram_links (chat_id,user_id,created_at) VALUES (?,?,?)
                  ON CONFLICT(chat_id) DO UPDATE SET user_id=excluded.user_id, created_at=excluded.created_at`)
        .run(String(chatId), userId, now());
    },
    async getUserIdByChat(chatId) {
      const row = db.prepare('SELECT user_id FROM telegram_links WHERE chat_id=?').get(String(chatId));
      return row ? row.user_id : null;
    },
    async listChatsByUser(userId) {
      return db.prepare('SELECT chat_id FROM telegram_links WHERE user_id=?').all(userId).map(r => r.chat_id);
    },
    async unlinkChat(chatId) {
      db.prepare('DELETE FROM telegram_links WHERE chat_id=?').run(String(chatId));
    },
    async unlinkUser(userId) {
      db.prepare('DELETE FROM telegram_links WHERE user_id=?').run(userId);
    },
    /* --- Parolni tiklash --- */
    async createPasswordReset(userId, { tokenHash, ttlMinutes = 60 } = {}) {
      const exp = plusMinutes(ttlMinutes);
      db.prepare('DELETE FROM password_resets WHERE user_id=?').run(userId);
      db.prepare('INSERT INTO password_resets (token_hash,user_id,expires_at) VALUES (?,?,?)')
        .run(tokenHash, userId, exp);
      return { expiresAt: exp };
    },
    async consumePasswordReset(tokenHash) {
      const row = db.prepare('SELECT user_id,expires_at FROM password_resets WHERE token_hash=?').get(tokenHash);
      if (!row) return null;
      db.prepare('DELETE FROM password_resets WHERE token_hash=?').run(tokenHash);
      if (row.expires_at < now()) return null;
      return row.user_id;
    },
    /* --- Shaxsiy Telegram bot (foydalanuvchining o'z boti) --- */
    async saveBot({ userId, botToken, botUsername, secret }) {
      // Qayta ulashda chat_id tozalanadi (yangi chat bog'lanadi).
      db.prepare(`INSERT INTO telegram_bots (user_id,bot_token,bot_username,secret,chat_id,created_at)
                  VALUES (?,?,?,?,NULL,?)
                  ON CONFLICT(user_id) DO UPDATE SET bot_token=excluded.bot_token,
                    bot_username=excluded.bot_username, secret=excluded.secret,
                    chat_id=NULL, created_at=excluded.created_at`)
        .run(userId, botToken, botUsername || null, secret, now());
    },
    async getBotByUser(userId) {
      return db.prepare('SELECT * FROM telegram_bots WHERE user_id=?').get(userId) || null;
    },
    async getBotBySecret(secret) {
      return db.prepare('SELECT * FROM telegram_bots WHERE secret=?').get(secret) || null;
    },
    async setBotChat(userId, chatId) {
      db.prepare('UPDATE telegram_bots SET chat_id=? WHERE user_id=?').run(String(chatId), userId);
    },
    async setBotAi(userId, { apiKey, model, provider }) {
      db.prepare('UPDATE telegram_bots SET ai_api_key=?, ai_model=?, ai_provider=? WHERE user_id=?')
        .run(apiKey || null, model || null, provider || null, userId);
    },
    async deleteBotByUser(userId) {
      db.prepare('DELETE FROM telegram_bots WHERE user_id=?').run(userId);
      db.prepare('DELETE FROM telegram_reminders WHERE user_id=?').run(userId);
    },
    /* --- Eslatmalar (cron) --- */
    async listBotsWithChat() {
      return db.prepare('SELECT * FROM telegram_bots WHERE chat_id IS NOT NULL').all();
    },
    async getReminderState(userId) {
      const row = db.prepare('SELECT state FROM telegram_reminders WHERE user_id=?').get(userId);
      if (!row) return null;
      try { return JSON.parse(row.state); } catch { return null; }
    },
    async setReminderState(userId, state) {
      db.prepare(`INSERT INTO telegram_reminders (user_id,state,updated_at) VALUES (?,?,?)
                  ON CONFLICT(user_id) DO UPDATE SET state=excluded.state, updated_at=excluded.updated_at`)
        .run(userId, JSON.stringify(state || {}), now());
    },
    close() { db.close(); }
  };
}

/* ------------------------- Postgres (prod/Neon) -------------------------- */
async function postgresDb(url) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url);
  await sql`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT,
    password_hash TEXT NOT NULL, created_at TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 0)`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0`;
  await sql`CREATE TABLE IF NOT EXISTS app_data (
    user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS telegram_links (
    chat_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS telegram_link_codes (
    code TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS telegram_bots (
    user_id TEXT PRIMARY KEY, bot_token TEXT NOT NULL, bot_username TEXT,
    secret TEXT NOT NULL, chat_id TEXT, created_at TEXT NOT NULL)`;
  await sql`ALTER TABLE telegram_bots ADD COLUMN IF NOT EXISTS ai_api_key TEXT`;
  await sql`ALTER TABLE telegram_bots ADD COLUMN IF NOT EXISTS ai_model TEXT`;
  await sql`ALTER TABLE telegram_bots ADD COLUMN IF NOT EXISTS ai_provider TEXT`;
  await sql`CREATE TABLE IF NOT EXISTS telegram_reminders (
    user_id TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at TEXT NOT NULL)`;
  return {
    kind: 'postgres',
    async createUser({ email, name, passwordHash }) {
      const id = crypto.randomUUID(), at = now();
      await sql`INSERT INTO users (id,email,name,password_hash,created_at,token_version)
                VALUES (${id},${email},${name || ''},${passwordHash},${at},0)`;
      return { id, email, name: name || '', createdAt: at, token_version: 0 };
    },
    async getUserByEmail(email) {
      const r = await sql`SELECT * FROM users WHERE email=${email}`;
      return r[0] || null;
    },
    async getUserById(id) {
      const r = await sql`SELECT * FROM users WHERE id=${id}`;
      return r[0] || null;
    },
    async updatePassword(userId, passwordHash) {
      await sql`UPDATE users SET password_hash=${passwordHash}, token_version=token_version+1 WHERE id=${userId}`;
    },
    async bumpTokenVersion(userId) {
      await sql`UPDATE users SET token_version=token_version+1 WHERE id=${userId}`;
    },
    async saveData(userId, dataJson) {
      const at = now();
      await sql`INSERT INTO app_data (user_id,data,updated_at) VALUES (${userId},${dataJson},${at})
                ON CONFLICT (user_id) DO UPDATE SET data=EXCLUDED.data, updated_at=EXCLUDED.updated_at`;
      return { updatedAt: at };
    },
    async getData(userId) {
      const r = await sql`SELECT data,updated_at FROM app_data WHERE user_id=${userId}`;
      return r[0] ? { data: r[0].data, updatedAt: r[0].updated_at } : null;
    },
    async listUsers() {
      return await sql`
        SELECT u.id,u.email,u.name,u.created_at,
               (SELECT updated_at FROM app_data a WHERE a.user_id=u.id) AS data_updated_at
        FROM users u ORDER BY u.created_at DESC`;
    },
    /* --- Telegramni ulash --- */
    async createLinkCode(userId, { code, ttlMinutes = 15 } = {}) {
      const c = code || crypto.randomInt(0, 1e6).toString().padStart(6, '0');
      const exp = plusMinutes(ttlMinutes);
      await sql`DELETE FROM telegram_link_codes WHERE user_id=${userId}`;
      await sql`INSERT INTO telegram_link_codes (code,user_id,expires_at) VALUES (${c},${userId},${exp})`;
      return { code: c, expiresAt: exp };
    },
    async consumeLinkCode(code) {
      const r = await sql`SELECT user_id,expires_at FROM telegram_link_codes WHERE code=${code}`;
      const row = r[0];
      if (!row) return null;
      await sql`DELETE FROM telegram_link_codes WHERE code=${code}`;
      if (row.expires_at < now()) return null;
      return row.user_id;
    },
    async linkChat(chatId, userId) {
      await sql`INSERT INTO telegram_links (chat_id,user_id,created_at)
                VALUES (${String(chatId)},${userId},${now()})
                ON CONFLICT (chat_id) DO UPDATE SET user_id=EXCLUDED.user_id, created_at=EXCLUDED.created_at`;
    },
    async getUserIdByChat(chatId) {
      const r = await sql`SELECT user_id FROM telegram_links WHERE chat_id=${String(chatId)}`;
      return r[0] ? r[0].user_id : null;
    },
    async listChatsByUser(userId) {
      const r = await sql`SELECT chat_id FROM telegram_links WHERE user_id=${userId}`;
      return r.map(x => x.chat_id);
    },
    async unlinkChat(chatId) {
      await sql`DELETE FROM telegram_links WHERE chat_id=${String(chatId)}`;
    },
    async unlinkUser(userId) {
      await sql`DELETE FROM telegram_links WHERE user_id=${userId}`;
    },
    /* --- Parolni tiklash --- */
    async createPasswordReset(userId, { tokenHash, ttlMinutes = 60 } = {}) {
      const exp = plusMinutes(ttlMinutes);
      await sql`DELETE FROM password_resets WHERE user_id=${userId}`;
      await sql`INSERT INTO password_resets (token_hash,user_id,expires_at) VALUES (${tokenHash},${userId},${exp})`;
      return { expiresAt: exp };
    },
    async consumePasswordReset(tokenHash) {
      const r = await sql`SELECT user_id,expires_at FROM password_resets WHERE token_hash=${tokenHash}`;
      const row = r[0];
      if (!row) return null;
      await sql`DELETE FROM password_resets WHERE token_hash=${tokenHash}`;
      if (row.expires_at < now()) return null;
      return row.user_id;
    },
    /* --- Shaxsiy Telegram bot (foydalanuvchining o'z boti) --- */
    async saveBot({ userId, botToken, botUsername, secret }) {
      // Qayta ulashda chat_id tozalanadi (yangi chat bog'lanadi).
      await sql`INSERT INTO telegram_bots (user_id,bot_token,bot_username,secret,chat_id,created_at)
                VALUES (${userId},${botToken},${botUsername || null},${secret},NULL,${now()})
                ON CONFLICT (user_id) DO UPDATE SET bot_token=EXCLUDED.bot_token,
                  bot_username=EXCLUDED.bot_username, secret=EXCLUDED.secret,
                  chat_id=NULL, created_at=EXCLUDED.created_at`;
    },
    async getBotByUser(userId) {
      const r = await sql`SELECT * FROM telegram_bots WHERE user_id=${userId}`;
      return r[0] || null;
    },
    async getBotBySecret(secret) {
      const r = await sql`SELECT * FROM telegram_bots WHERE secret=${secret}`;
      return r[0] || null;
    },
    async setBotChat(userId, chatId) {
      await sql`UPDATE telegram_bots SET chat_id=${String(chatId)} WHERE user_id=${userId}`;
    },
    async setBotAi(userId, { apiKey, model, provider }) {
      await sql`UPDATE telegram_bots SET ai_api_key=${apiKey || null}, ai_model=${model || null}, ai_provider=${provider || null} WHERE user_id=${userId}`;
    },
    async deleteBotByUser(userId) {
      await sql`DELETE FROM telegram_bots WHERE user_id=${userId}`;
      await sql`DELETE FROM telegram_reminders WHERE user_id=${userId}`;
    },
    /* --- Eslatmalar (cron) --- */
    async listBotsWithChat() {
      return await sql`SELECT * FROM telegram_bots WHERE chat_id IS NOT NULL`;
    },
    async getReminderState(userId) {
      const r = await sql`SELECT state FROM telegram_reminders WHERE user_id=${userId}`;
      if (!r[0]) return null;
      try { return JSON.parse(r[0].state); } catch { return null; }
    },
    async setReminderState(userId, state) {
      await sql`INSERT INTO telegram_reminders (user_id,state,updated_at) VALUES (${userId},${JSON.stringify(state || {})},${now()})
                ON CONFLICT (user_id) DO UPDATE SET state=EXCLUDED.state, updated_at=EXCLUDED.updated_at`;
    },
    close() {}
  };
}

/** Muhitga qarab mos bazani ochadi. */
export async function openDb(opts = {}) {
  // Vercel'ning turli integratsiyalari turli nom qo'yadi.
  const url = opts.databaseUrl || process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) return postgresDb(url);
  const file = opts.file || process.env.DB_FILE || ':memory:';
  return await sqliteDb(file);
}
