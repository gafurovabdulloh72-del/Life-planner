# Qanday ishlaydi

## Ma'lumot oqimi

1. **Telegram** → ko'prik long polling bilan xabarni oladi (`getUpdates`).
   Ochiq port yoki domen kerak emas — kompyuter o'zi so'rab turadi.
2. **Ovoz → matn** — fayl yuklab olinadi va modelga yuboriladi.
3. **Matn → amallar** — modelga bazadagi mavjud nomlar (odatlar, kitoblar,
   loyihalar, ochiq vazifalar) ham beriladi, shuning uchun "montajni yubordim"
   deganda u aynan qaysi vazifa ekanini topadi.
4. **Amallarni qo'llash** — har bir amal `ops.js` dagi aniq funksiyaga tushadi.
   Model faqat **qaysi amal va qanday qiymat** ekanini aytadi; faylga yozishni
   model emas, kod bajaradi. Shu sababli model xato qilsa ham, faylga
   sxemaga mos yozuvdan boshqa narsa tushmaydi.
5. **Yozish** — lock olinadi, zaxira olinadi, vaqtinchalik faylga yozilib
   `rename` bilan almashtiriladi (atomik).
6. **Ilova** — faylni kuzatib turadi va o'zgarishni sezsa qayta o'qiydi.

## Nega model to'g'ridan-to'g'ri JSON yozmaydi

Agar modelga "faylni yangila" deyilsa, u butun bazani qayta yozishi kerak
bo'lardi — bitta xato bilan oylik ma'lumot yo'qoladi. Hozirgi usulda model
eng ko'pi bilan noto'g'ri amal taklif qiladi, u esa `validate()` dan o'tmaydi
yoki `/bekor` bilan qaytariladi.

## Amallar ro'yxati

`bridge/src/ops.js` → `OP_KINDS`. Yangi amal qo'shish uchun:

1. `OP_KINDS` ga nom qo'shing.
2. `applyOp` ga `case` yozing — faqat sxema ruxsat bergan maydonlarni to'ldiring.
3. `interpret.js` dagi ko'rsatmaga bir qator qo'shing.
4. `test/ops.test.js` ga test yozing.

## Ziddiyatlar

Ilova ham, ko'prik ham butun bazani qayta yozadi. Agar ilova ochiq turib
ko'prik yozsa, ilova eski nusxani saqlab qo'yishi mumkin edi — shuning uchun
ilova fayl o'zgarishini kuzatadi va darhol qayta o'qiydi. Modal oyna ochiq
bo'lsa (foydalanuvchi nimadir yozyapti), yangilash u yopilguncha kutadi.
