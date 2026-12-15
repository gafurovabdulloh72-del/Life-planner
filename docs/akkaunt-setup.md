# Akkaunt tizimi — Vercel sozlamasi

Login/registratsiya sahifasi, API va ma'lumotlar bazasi `web/` ichida.
Backend serversiz (Vercel Functions) ishlaydi, ma'lumotlar Postgres'da saqlanadi.

## Tuzilma

```
web/
  index.html          — yuklab olish sahifasi
  login.html          — kirish / ro'yxatdan o'tish (yarim ekran)
  updates/latest.json — yangilanish feed'i
  api/                — serversiz funksiyalar
    register.mjs  login.mjs  me.mjs  data.mjs  admin-users.mjs
  lib/                — umumiy mantiq (auth, db, handlers) + testlar
```

## Vercel sozlamasi (bir martalik)

1. **Root Directory = `web`**
   Project → Settings → Build & Deployment → Root Directory → `web`.
   (Shu bilan faqat `web/` o'rnatiladi — og'ir Electron paketi tushmaydi,
   va `web/api/*` funksiyalari ishga tushadi.)

2. **Ma'lumotlar bazasi — Postgres**
   Project → Storage → Create → **Postgres (Neon)** → ulang.
   Bu avtomat ravishda `DATABASE_URL` muhit o'zgaruvchisini qo'shadi.

3. **Muhit o'zgaruvchilari** (Settings → Environment Variables):
   | Nomi          | Qiymati                                   |
   |---------------|-------------------------------------------|
   | `AUTH_SECRET` | uzun tasodifiy satr (kamida 32 belgi)     |
   | `ADMIN_EMAIL` | sizning email (foydalanuvchilarni ko'rish)|
   | `DATABASE_URL`| Postgres ulagan bo'lsa avtomat qo'shiladi |

   `AUTH_SECRET` yaratish uchun (terminalda):
   ```bash
   openssl rand -hex 32
   ```

4. **Redeploy** — Deployments → oxirgi deploy → Redeploy.

## Tekshirish

- `https://<domen>/login` — kirish sahifasi ochiladi.
- Ro'yxatdan o'ting → "Xush kelibsiz" chiqadi.
- `https://<domen>/api/me` tokensiz → `401` (himoya ishlayapti).

## API

| Yo'l                | Usul | Vazifa                          |
|---------------------|------|---------------------------------|
| `/api/register`     | POST | ro'yxatdan o'tish               |
| `/api/login`        | POST | kirish                          |
| `/api/me`           | GET  | joriy foydalanuvchi (token bilan)|
| `/api/data`         | GET  | serverdagi ma'lumotni olish     |
| `/api/data`         | PUT  | ma'lumotni serverga saqlash     |
| `/api/admin-users`  | GET  | barcha foydalanuvchilar (admin) |

Token `Authorization: Bearer <token>` sarlavhasida yuboriladi.

## Xavfsizlik

- Parollar `scrypt` + tasodifiy tuz bilan hash qilinadi, ochiq saqlanmaydi.
- Sessiya tokeni HMAC-SHA256 bilan imzolanadi (`AUTH_SECRET`), 30 kun amal qiladi.
- `AUTH_SECRET` yo'q bo'lsa API ishlamaydi (sukut bilan emas, aniq xato).
- Admin ro'yxati faqat `ADMIN_EMAIL` egasiga ochiladi.

## Lokal test

```bash
npm test --workspace web      # 12 ta backend testi
```

Lokal ishlab chiqishda `DATABASE_URL` bo'lmasa, `node:sqlite` fayli ishlatiladi
(`DB_FILE` bilan belgilash mumkin) — Postgres'siz ham sinash mumkin.
