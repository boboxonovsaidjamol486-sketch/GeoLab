# Natijalar va tahlil (Phase 7)

Hamma hisob-kitob serverda (`supabase/migrations/…0009_analytics.sql`), brauzer faqat ko'rsatadi. Har bir funksiya `auth.uid()` bo'yicha filtrlanadi: foydalanuvchi faqat o'z natijasini ko'radi.

## Funksiyalar
| Funksiya | Nima qaytaradi | Qayerda ishlatiladi |
|---|---|---|
| `analytics_overview()` | umumiy ko'rsatkichlar, har bo'lim bo'yicha alohida, oxirgi 5 test, o'sish grafigi (10 nuqta), davom etayotgan urinishlar, zaif mavzular | Dashboard |
| `analytics_section(slug)` | bo'lim xulosasi, mavzular, qiyinlik, testlar orasidagi o'zgarish (delta), savol boshiga vaqt | Statistika tabi |
| `analytics_progress(slug, davr, soni, vaqt_zonasi)` | kunlik / haftalik / oylik seriya (faolsiz davrlar ham qatorda) | Statistika → Progress |
| `list_mistakes(slug, tarix, limit, offset)` | noto'g'ri javob berilgan savollar: to'g'ri javob, tushuntirish, necha marta xato | Xatolar daftari / tarixi |

## Ta'riflar (raqam nimani anglatadi)
- **Aniqlik** = olingan ball / avtomatik baholangan maksimal ball. Qo'lda tekshirilishi kutilayotgan (long answer) savollarning bali maxrajga **kirmaydi**, aks holda aniqlik sun'iy pasayib ketardi (`results.pending_points`). Hammasi kutilayotgan bo'lsa aniqlik **NULL** ("—" ko'rinadi, "0%" emas).
- **O'rtacha natija** = urinishlar aniqliklarining oddiy o'rtachasi.
- **Mavzu / qiyinlik aniqligi** = to'g'ri javoblar / javob berilgan (avtomatik baholangan) savollar. Javobsiz va kutilayotganlar kirmaydi.
- **Mavzular qamrovi** = kamida bitta savoliga javob berilgan mavzular / bo'limdagi barcha mavzular. Bu "o'zlashtirilgan" degani **emas**: o'zlashtirish chegarasi o'zboshimchalik bo'lardi, shuning uchun uni o'ylab topmadim.
- **Zaif mavzu** = kamida 3 ta javob berilgan va aniqligi 70% dan past (chegara `analytics_overview` ichida; kerak bo'lsa o'zgartiring).
- **Davrlar** foydalanuvchi vaqt zonasi bo'yicha (brauzerdan olinadi, standart `Asia/Tashkent`), hafta dushanbadan boshlanadi.
- **Hal qilingan xato** = savolga eng oxirgi javob to'g'ri bo'lgan.
- Faqat **topshirilgan yoki muddati tugagan** urinishlar hisoblanadi; davom etayotgani hisoblanmaydi.

## Qarorlar (nima uchun)
1. **Serverda hisoblash.** Brauzerga hamma natijani yuklab, u yerda hisoblash sekin va xavfli bo'lardi; endi bitta so'rov tayyor javob qaytaradi.
2. **`security definer` + aniq filtr.** Funksiya `answers` va maxfiy `question_keys` ga kira olishi kerak; himoya har so'rovdagi `user_id = auth.uid()` va testlar bilan ta'minlanadi.
3. **Xatolar daftarida to'g'ri javob ko'rinadi.** Bu oshkor qilish emas: savol foydalanuvchining topshirilgan urinishida allaqachon ko'rilgan (natija sahifasi bilan bir xil qoida).
4. **Faolsiz davrlar qatorda.** Grafikda bo'shliq ko'rinadi, soxta uzluksizlik bo'lmaydi.
5. **Ma'lumot yo'q = bo'sh holat.** Hech qayerda ixtiro qilingan raqam yo'q (testlar tekshiradi).

## Testlar topgan va tuzatilgan xavfsizlik masalasi
Postgres har bir yangi funksiyaga standart bo'yicha **hammaga EXECUTE** beradi. `ALTER DEFAULT PRIVILEGES IN SCHEMA …` buni olib tashlamaydi. Natijada Phase 7 funksiyalarini `anon` ham chaqira olardi. Tuzatish (migratsiya 6): `ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC` (sxemasiz). Endi `rls.test.sql` da qo'riqchi test bor: `anon` hech bir funksiyani chaqira olmaydi, `authenticated` esa aniq ruxsat ro'yxatidagi 10 ta funksiyanigina. Kelajakda yangi funksiya tasodifan ochiq qolsa, test yiqiladi.

## Sinov
- SQL (`npm run db:test`): `analytics.test.sql`: 3 urinish, 2 mavzu, 3 qiyinlik, boshqa bo'lim, kutilayotgan javob, vaqt zonasi (bir xil urinish Tashkent bo'yicha D-1, UTC bo'yicha D-2 kuniga tushadi), 2 ta boshqa foydalanuvchi. Kutilgan qiymatlar qo'lda hisoblangan (masalan umumiy aniqlik (7+1)/(16+1) = 47,06%).
- Izolyatsiya testi mutatsiya bilan tekshirilgan. Birinchi variant zaif ekani aniqlandi (faqat umumiy sonni tekshirardi), kuchaytirildi va endi foydalanuvchi filtrini olib tashlasak yiqiladi.
- JS (`npm test`): xizmat qatlami (RPC parametr nomlari SQL bilan solishtiriladi), dashboard, statistika va xatolar sahifalari.

## Hali yo'q
- **Dashboard va statistika haqiqiy Supabase'da hali sinalmagan** (kalitlar kerak).
- **"Belgilangan savollar" (bookmarks) sahifasi**: Phase 9.
- **Oylik/haftalik "statistika jadvali"** hozir ro'yxat ko'rinishida (davr bo'yicha test soni, javoblar, vaqt, aniqlik). Alohida jadval ko'rinishi talab qilinsa, qo'shamiz.
- Zaif mavzu chegarasi (3 javob, 70%) va davr uzunliklari (14 kun / 12 hafta / 12 oy) hozircha qat'iy.
