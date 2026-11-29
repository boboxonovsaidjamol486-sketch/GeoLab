# GeoLab: geografiya ta'lim platformasi

Vanilla JS (ES Modules) + Supabase + Cloudflare Pages.

## Phase 1 holati
Tayyor: papkalar tuzilmasi, dizayn tizimi (dark/light), sahifa qobig'i (sidebar, router), 4 bo'lim konfiguratsiyasi, dizayn tizimi sahifasi.
Hali yo'q (keyingi phase'lar): Supabase ulanishi, autentifikatsiya, baza, savollar, testlar, tahlil, import.

## Phase 2 holati
Tayyor: dashboard (statistika kartalari, o'sish grafigi, bo'lim progressi, oxirgi testlar, tavsiyalar), bo'lim sahifalari (Mavzular, Testlar, Statistika, Xatolar daftari, Belgilanganlar), breadcrumb, yuklanish/xato/bo'sh holatlar, birlik testlar (`npm test`).
Ma'lumot hozircha `src/services/stats.js` dagi bo'sh shartnomadan keladi; haqiqiy ma'lumot Phase 3-7 da ulanadi.

## Phase 3 holati
Kod tayyor: ro'yxatdan o'tish, kirish, email tasdiqlash, chiqish, parolni tiklash, profil tahriri, sessiyani saqlash, kirish himoyasi (router).
Supabase kalitlari kiritilmaguncha ilova "sozlanmagan" sahifasini ko'rsatadi. Sozlash: `docs/SUPABASE_SETUP.md`.
Testlar: `npm install` va `npm test` (jsdom forma testlari uchun).

## Phase 4 holati
Tayyor: 15 ta jadval, RLS, ustun darajasidagi huquqlar, triggerlar, ma'lumotnoma seed (4 bo'lim). Hujjat: `docs/DATABASE.md`. Baza testlari: `npm run db:test` (PostgreSQL 15+ kerak).
Hali Supabase'ga qo'llanmagan: kalitlar kutilmoqda.

## Phase 5 holati
Tayyor: javobni server tomonida tekshirish funksiyalari (SQL, 8 tur), savol JSON formati va tekshiruvchi, 8 turdagi savol komponentlari, takroriy savol xeshi. Hujjat: `docs/QUESTION_FORMAT.md`.
Savol turlari namunasi: `#/design-system`. Savollarni bazaga yuklash Phase 8 da; mijoz savol ko'rsatadi, to'g'rilikni server tekshiradi.

## Phase 6 holati
Tayyor: test boshlash/davom ettirish, savollar o'rtasida yurish, belgilash, taymer (server vaqti), uzilishga chidamli saqlash, avto-topshirish, baholash, natija va xatolar tahlili, aralash test funksiyasi (server). Hujjat: `docs/TEST_ENGINE.md`.
Sinov: `npm test` (JS), `npm run db:test` (SQL).

## Phase 7 holati
Tayyor: dashboard haqiqiy natijalardan (server hisobi), bo'lim statistikasi (kunlik/haftalik/oylik progress, mavzular, qiyinlik, testlar orasidagi o'zgarish, tezlik), Xatolar daftari va tarixi. Hujjat: `docs/ANALYTICS.md`.
Xavfsizlik: yangi funksiyalar standart bo'yicha yopiq; `rls.test.sql` ruxsat ro'yxatini tekshiradi.

## Phase 8 holati
Tayyor: savollarni import qilish: JSON, Word (.docx), matnli PDF; preview, tahrirlash, aniq tasdiq, hisobot (`#/import`). Server tomoni: Edge Function'lar `import-questions`, `parse-document` va faqat `service_role` chaqira oladigan `import_questions()` (migratsiya 10). Hujjat: `docs/IMPORT.md`.
Skanerlangan PDF: OCR arxitekturasi bor, lekin sozlanmaguncha ishlamaydi va buni aniq aytadi. Haqiqiy Supabase va OCR kaliti bilan sinov hali qilinmagan (`docs/IMPORT.md`, "Sinalmagan joylar").
Sinov: `npm test` (JS), `npm run db:test` (SQL), `npm run db:test:contract` (JS<->SQL).

## Ishga tushirish
ES modullar `file://` orqali ishlamaydi, lokal server kerak:

    python3 -m http.server 8080

Brauzerda http://localhost:8080 oching. Dizayn tizimi: `#/design-system`.

## Xavfsizlik qoidalari
- `service_role` kaliti hech qachon frontendda va GitHub'da bo'lmaydi.
- Haqiqiy kalitlar `.env` da (gitignore'da); `.env.example` faqat namuna.
- Baholash va to'g'ri javoblar faqat server tomonida (Phase 4-6).

Arxitektura: `docs/ARCHITECTURE.md`.
