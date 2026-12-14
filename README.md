# Life Planner

macOS ilovasi (Apple Silicon) + Telegram ko'prigi. Ovozli xabar tashlaysiz —
yozuv kompyuterdagi dasturda paydo bo'ladi.

```
Telegram (ovoz)  →  ko'prik  →  life-planner.json  →  Life Planner.app
                     ↑                               (o'zi yangilanadi)
             ovoz→matn, matn→amal
```

## Tuzilishi

| Papka | Nima |
|---|---|
| `app/` | Electron ilovasi — 17 bo'lim, hamma ma'lumot bitta JSON faylda |
| `bridge/` | Telegram boti: ovozni matnga o'giradi, matnni yozuvga aylantiradi |
| `scripts/` | `.pkg` yig'ish va ko'prikni fon xizmati qilib o'rnatish |
| `launchd/` | macOS avtomatik ishga tushirish sozlamasi |

Ma'lumot fayli: `~/Library/Application Support/Life Planner/life-planner.json`
Zaxiralar (oxirgi 60 ta): o'sha papkadagi `Backups/`

## O'rnatish

### 1. Ilova

```bash
npm install
npm run build:pkg
```

`dist/Life-Planner-1.0.0-Apple-Silicon.pkg` hosil bo'ladi — uni o'rnating.

### 2. Telegram boti

[@BotFather](https://t.me/BotFather) da bot yarating, tokenni oling.
Chat ID ni bilish uchun botga bir xabar yozing va:

```bash
curl -s "https://api.telegram.org/bot<TOKEN>/getUpdates" | grep -o '"id":[0-9-]*' | head -1
```

### 3. Ko'prik

```bash
bash scripts/install-bridge.sh
```

Birinchi ishga tushishda sozlama fayli yaratiladi:
`~/.config/life-planner/bridge.json` — uni to'ldiring:

```json
{
  "telegramToken": "123456:AA...",
  "allowedChatIds": ["123456789"],
  "transcribeProvider": "gemini",
  "interpretProvider": "claude",
  "geminiKey": "...",
  "claudeKey": "sk-ant-...",
  "timezone": "Asia/Tashkent",
  "dailyReportAt": "21:30",
  "weeklyReportAt": "sun 20:00"
}
```

So'ng skriptni qayta ishga tushiring. Bot kompyuter yonganda o'zi ishlaydi.

```bash
tail -f ~/Library/Logs/life-planner-bridge.log     # jurnal
launchctl bootout gui/$(id -u)/uz.abdulloh.lifedesk.bridge   # to'xtatish
bash scripts/uninstall-bridge.sh                 # butunlay olib tashlash
```

## Qanday ishlatiladi

Botga shunchaki gapiring:

| Aytganingiz | Nima bo'ladi |
|---|---|
| "ertalab 5 da turdim" | «Erta turish» odati belgilanadi, kunlik izohga `05:00` yoziladi |
| "50 ming non va sutga ketdi" | Moliyaga 50 000 so'm xarajat |
| "ertaga soat 10 da shifokorga borishim kerak" | Ertangi kunga vazifa, vaqti 10:00 |
| "Atomic Habits dan 25 bet o'qidim" | Kitobga +25 bet, foiz yangilanadi |
| "7 soat uxladim, kayfiyat yaxshi" | Kunlik: uyqu 7, kayfiyat 4 |
| "40 daqiqa yugurdim" | Mashg'ulot yozuvi |

Buyruqlar: `/bugun` `/hafta` `/bekor` `/holat` `/yordam`

Kunlik hisobot har kuni 21:30 da, haftalik yakshanba 20:00 da o'zi keladi.

## Modellar

Ovozni matnga o'girish Claude'da yo'q (u audio qabul qilmaydi), shuning uchun
ikki bosqich ikki xil modelga bo'lingan:

| Bosqich | Tanlov | Sozlama |
|---|---|---|
| Ovoz → matn | Gemini `gemini-3.5-transcribe` yoki ElevenLabs `scribe_v1` | `transcribeProvider` |
| Matn → amal | Claude `claude-sonnet-5-5` yoki Gemini | `interpretProvider` |

O'zbek tilini tanish mukammal emas — agar natija qoniqtirmasa,
`"transcribeProvider": "elevenlabs"` ga o'tib ko'ring (u `uzb` tilini aniq
belgilab yuboradi).

## Xavfsizlik

- Bot faqat `allowedChatIds` dagi suhbatlarni eshitadi, qolganini jurnalga
  yozib tashlab yuboradi.
- Har yozuvdan oldin zaxira olinadi, `/bekor` oxirgisini qaytaradi.
- Yozuvdan oldin ma'lumot ilovaning o'z `validate()` qoidalaridan o'tadi —
  model noto'g'ri narsa qaytarsa, fayl buzilmaydi.
- Ilova va ko'prik bitta lock faylini baham ko'radi, shuning uchun
  ikkalasi bir vaqtda yozib qo'ymaydi.
- Ilovaning o'zi internetga chiqmaydi (`connect-src 'none'`). Tashqariga
  faqat ko'prik chiqadi: Telegram va tanlangan model API'si.

## Avtomatik yangilanish

Yangi versiya chiqarilganda ilova buni **30 soniya ichida** sezadi va yuqorida
ogohlantirish chiqaradi. Ilova hech narsani o'zi yuklab olmaydi va o'rnatmaydi —
faqat xabar beradi, siz bosganingizda brauzerda yuklab olish sahifasi ochiladi.

Tekshiruv **asosiy jarayonda** bajariladi, interfeysda emas: shu sababli
ilovaning "internetga chiqmaslik" qoidasi (`connect-src 'none'`) buzilmaydi.

### Qanday ishlaydi

```
web/public/updates/latest.json   →  Vercel  →  ilova har 30 soniyada tekshiradi
```

`web/` papkasini Vercel'ga ulaysiz (Root Directory: `web`). Keyin ilovadagi
`app/src/update.json` ichida `feedUrl` ni o'z manzilingizga almashtiring:

```json
{ "feedUrl": "https://<sizning-manzilingiz>/updates/latest.json", "intervalMs": 30000 }
```

Fayl `Cache-Control: max-age=10` bilan beriladi, so'rovlar esa `ETag` ishlatadi —
shuning uchun 30 soniyalik tekshiruv deyarli trafik sarflamaydi (o'zgarmagan
bo'lsa server `304` qaytaradi).

### Yangi versiya chiqarish

```bash
bash scripts/release.sh 1.1.0 "Nima yangilandi"
```

Skript: versiyani uch joyda oshiradi → testlarni ishga tushiradi → `.pkg` yig'adi
→ SHA256 hisoblaydi → `latest.json` ni yozadi. So'ng `git push` qilasiz (Vercel
o'zi qayta chiqaradi) va `gh release create` bilan paketni yuklaysiz.

### Xavfsizlik

- Yuklab olish havolasi **https** bo'lishi va **o'sha domendan** bo'lishi shart —
  `latest.json` buzib yozilsa ham ilova boshqa saytga olib bormaydi.
- Versiya raqamlari matn sifatida emas, raqam sifatida solishtiriladi
  (`1.0.10` > `1.0.9`).
- Server javob bermasa yoki buzuq JSON qaytarsa, ilova oddiy ishlayveradi.
- `"required": true` qo'ysangiz, ogohlantirishni yopib bo'lmaydi.

## Testlar

```bash
npm test        # 92 ta test (app: 35, bridge: 57)
```
