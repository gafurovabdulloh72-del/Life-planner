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
    account/logout-all.mjs          — barcha qurilmalardan chiqish
    telegram/link-code.mjs          — ulash kodi (dastur)
    telegram/status.mjs  unlink.mjs — ulash holati / uzish (dastur)
    telegram/confirm.mjs  data.mjs  — ko'prik (bot) uchun (BRIDGE_SECRET)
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
   | `AUTH_SECRET`   | uzun tasodifiy satr (kamida 32 belgi)     |
   | `ADMIN_EMAIL`   | sizning email (foydalanuvchilarni ko'rish)|
   | `DATABASE_URL`  | Postgres ulagan bo'lsa avtomat qo'shiladi |
   | `BRIDGE_SECRET` | Telegram ko'prigi uchun maxfiy kalit      |

   `BRIDGE_SECRET` — bu kalit Telegram botiga chat'ni akkauntga bog'lash va
   akkaunt ma'lumotini o'qish/yozish huquqini beradi. Uni ko'prikdagi
   `bridgeSecret` (yoki `LIFE_PLANNER_BRIDGE_SECRET`) bilan **bir xil** qo'ying.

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
| `/api/account/logout-all` | POST | barcha qurilmalardan chiqish |
| `/api/telegram/link-code` | POST | ulash kodi olish (dastur)   |
| `/api/telegram/status`    | GET  | Telegram ulanganmi (dastur) |
| `/api/telegram/unlink`    | POST | Telegramni uzish (dastur)   |
| `/api/telegram/confirm`   | POST | kodni chatga bog'lash (bot) |
| `/api/telegram/data`      | GET/PUT | chat akkaunti ma'lumoti (bot) |

Token `Authorization: Bearer <token>` sarlavhasida yuboriladi.
Bot endpointlari (`/api/telegram/confirm`, `/api/telegram/data`) `x-bridge-secret`
sarlavhasida `BRIDGE_SECRET` bilan himoyalangan.

## Xavfsizlik

- Parollar `scrypt` + tasodifiy tuz bilan hash qilinadi, ochiq saqlanmaydi.
- Sessiya tokeni HMAC-SHA256 bilan imzolanadi (`AUTH_SECRET`), 30 kun amal qiladi.
- Token ichida `tv` (versiya) bor: parol o'zgarsa yoki "hamma joydan chiqish"
  bosilsa versiya oshadi va eski tokenlar darhol bekor bo'ladi.
- `AUTH_SECRET` yo'q bo'lsa API ishlamaydi (sukut bilan emas, aniq xato).
- Admin ro'yxati faqat `ADMIN_EMAIL` egasiga ochiladi.
- Bot endpointlari `BRIDGE_SECRET` bilan himoyalangan; u yo'q bo'lsa ular ishlamaydi.

## Telegramni ulash

1. Dasturda (yoki saytda) kod oling — `POST /api/telegram/link-code` 6 xonali kod beradi.
2. Telegram botiga **`/ulash 123456`** deb yozing.
3. Bot kodni tekshiradi va chatni akkauntingizga bog'laydi. Shundan keyin
   botga yozgan narsangiz to'g'ridan-to'g'ri serverdagi akkauntingizga saqlanadi —
   Mac dasturi ochiq bo'lishi shart emas.

## Lokal test

```bash
npm test --workspace web      # backend testlari (19 ta)
cd bridge && npm test         # ko'prik testlari (62 ta)
```

Lokal ishlab chiqishda `DATABASE_URL` bo'lmasa, `node:sqlite` fayli ishlatiladi
(`DB_FILE` bilan belgilash mumkin) — Postgres'siz ham sinash mumkin.
