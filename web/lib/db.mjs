/**
 * Ma'lumotlar bazasi qatlami — bitta interfeys, ikki implementatsiya:
 *  - sqlite  (node:sqlite): lokal ishlab chiqish va testlar uchun
 *  - postgres (@neondatabase/serverless): Vercel'dagi prod uchun
 *
 * DATABASE_URL o'rnatilgan bo'lsa Postgres, aks holda sqlite fayli ishlatiladi.
 */
import crypto from 'node:crypto';

const now = () => new Date().toISOString();

/* --------------------------- SQLite (lokal) ------------------------------ */
async function sqliteDb(file) {
  // Dinamik import — node:sqlite eksperimental, faqat kerak bo'lganda yuklanadi.
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT,
      password_hash TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_data (
      user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);
  return {
    kind: 'sqlite',
    async createUser({ email, name, passwordHash }) {
      const id = crypto.randomUUID(), at = now();
      db.prepare('INSERT INTO users (id,email,name,password_hash,created_at) VALUES (?,?,?,?,?)')
        .run(id, email, name || '', passwordHash, at);
      return { id, email, name: name || '', createdAt: at };
    },
    async getUserByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE email=?').get(email) || null;
    },
    async getUserById(id) {
      return db.prepare('SELECT * FROM users WHERE id=?').get(id) || null;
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
    close() { db.close(); }
  };
}

/* ------------------------- Postgres (prod/Neon) -------------------------- */
async function postgresDb(url) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url);
  await sql`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT,
    password_hash TEXT NOT NULL, created_at TEXT NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS app_data (
    user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)`;
  return {
    kind: 'postgres',
    async createUser({ email, name, passwordHash }) {
      const id = crypto.randomUUID(), at = now();
      await sql`INSERT INTO users (id,email,name,password_hash,created_at)
                VALUES (${id},${email},${name || ''},${passwordHash},${at})`;
      return { id, email, name: name || '', createdAt: at };
    },
    async getUserByEmail(email) {
      const r = await sql`SELECT * FROM users WHERE email=${email}`;
      return r[0] || null;
    },
    async getUserById(id) {
      const r = await sql`SELECT * FROM users WHERE id=${id}`;
      return r[0] || null;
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
