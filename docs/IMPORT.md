# Savollarni import qilish (Phase 8)

## Umumiy oqim
```
Brauzer (#/import) ──JWT──> Edge Function ──service_role──> public.import_questions() ──> questions / question_options / question_keys
   fayl tanlash              tekshiradi:                       importerni QAYTA tekshiradi,
   tezkor preview            JWT, importer, hajm, tur,         savepoint har savolga,
   tahrirlash                validator (QAYTA), takroriy       to'g'ri javob indeks -> UUID
```
1. **Tahlil (brauzer):** JSON o'qiladi yoki DOCX/PDF `parse-document` ga yuboriladi. Har bir savol holat oladi: Yaroqli / Xato / Javobsiz / Takroriy / Ko'rib chiqish kerak.
2. **Preview va tahrirlash:** 6 ta hisob (jami, yaroqli, xato, takroriy, ko'rib chiqish, javobsiz). Savolni JSON orqali tahrirlash, javobni tezkor tanlash, o'chirish.
3. **Serverda tekshirish:** `import-questions` (`action: preview`) hammasini qayta tekshiradi va **mavzular hamda bazadagi takroriylarni** aniqlaydi. Bazaga yozmaydi.
4. **Tasdiq:** belgi qo'yilmaguncha tugma ishlamaydi. Server ham `confirm: true` va ko'rilgan yaroqli savollar soni (`confirmed_valid_count`) mosligini talab qiladi (mos kelmasa 409).
5. **Yozish:** `import_questions()`; hisobot ekranda va JSON fayl sifatida yuklab olinadi, jurnalga (`question_imports`) ham yoziladi.

## Importer qo'shish (bir marta, Supabase SQL Editor)
```sql
insert into public.question_importers (user_id) select id from auth.users where email = 'siz@pochta.uz';
```
Ro'yxatda bo'lmagan foydalanuvchi `#/import` da "Ruxsat yo'q" ko'radi, serverda esa 403 oladi.

## Joylashtirish
1. Migratsiya: `supabase db push` (…0010_question_import.sql).
2. Edge Function'lar: `supabase functions deploy import-questions` va `supabase functions deploy parse-document` (JWT tekshiruvi standart yoqiq, o'chirmang).
3. Faqat Cloudflare Pages manzilini ruxsat etish: `supabase secrets set ALLOWED_ORIGIN=https://<loyiha>.pages.dev`.
4. `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` Edge Function'ga Supabase tomonidan avtomatik beriladi. `service_role` frontendda va GitHub'da bo'lmaydi.
5. Kodni o'zgartirgach: `npm run sync:shared` (brauzer va server bir xil tekshiruvchini ishlatadi; test nusxalar farqini ushlaydi).

## Format
- **JSON:** `docs/QUESTION_FORMAT.md`. Bitta fayl = bitta bo'lim; fayldagi `section` siz tanlagan bo'limga teng bo'lishi shart. Maks. 5 MB va 500 savol.
- **DOCX/PDF** (maks. 10 MB, PDF 200 sahifagacha). Matnli raqamlash:
```
1. Savol matni            (1) | Savol 1: ham bo'ladi)
A) variant   B) variant   (A. | (A) | a) ham bo'ladi)
Javob: B                  (To'g'ri javob: B,D | Answer: B | true/false uchun: Javob: To'g'ri)
Izoh: tushuntirish
```
To'g'ri javob manbalari: `Javob:` qatori; variant oxiridagi `*`/`✓`/`(to'g'ri)`; hujjat oxiridagi "Javoblar" jadvali (`1-B 2-C`, Word jadvali ham bo'ladi); DOCX'da faqat bir variant qalin bo'lsa (bu "tasdiqlang" belgisi bilan). **Manbalar zid bo'lsa yoki javob yo'q bo'lsa, javob tanlanmaydi** ("Javobsiz"). Tur ajratish: variantli = single/multiple; `Javob: To'g'ri/Noto'g'ri` = true_false; variantsiz javob = short_answer yoki numerical (taxmin, "ko'rib chiqing" belgisi bilan).

## Nima ajratilmaydi (halol ro'yxat)
- `matching` (moslashtirish) hujjatdan avtomatik ajratilmaydi: JSON orqali qo'lda yozing.
- Rasm: DOCX'da rasm borligi aniqlanadi ("Ko'rib chiqish kerak"), lekin rasm faylining o'zi import qilinmaydi (Storage hali ulanmagan). `image` turi uchun `media.url` va `media.alt` ni qo'lda kiriting.
- Word'ning avtomatik raqamlashi (ro'yxat uslubi): raqam/harflar matnda yo'q, shuning uchun ogohlantirish beriladi. Matnli raqamlash ishlating.
- Ikki ustunli yoki murakkab maketli PDF'da qatorlar aralashishi mumkin; shuning uchun hamma PDF/DOCX savollari tahrirlash mumkin preview'dan o'tadi.
- "Ko'rib chiqish kerak" savollar faqat "Ko'rib chiqdim" bosilgach yoziladi.

## OCR (skanerlangan PDF)
- Matn qatlami yo'q PDF avtomatik aniqlanadi (sahifada 25 belgidan kam). OCR sozlanmagan bo'lsa server **422 `ocr_required`** qaytaradi va UI buni aytadi: hech qanday "muvaffaqiyat" ko'rsatilmaydi.
- Yoqish: `supabase secrets set OCR_PROVIDER=google-vision OCR_API_KEY=<kalit> [OCR_MAX_PAGES=20]`. Kalit faqat Edge Function muhitida; brauzerga, javobga va xato matniga chiqmaydi.
- OCR bilan olingan har bir savol "OCR manbasi" belgisi bilan "Ko'rib chiqish kerak" holatida keladi; javob hech qachon o'ylab topilmaydi.
- Xatolar: `ocr_failed` (xizmat/tarmoq), `ocr_too_large`, `ocr_empty`, `ocr_not_configured`.
- Provayder qo'shish: `supabase/functions/_shared/ocr.js` da `runOcr` bir xil shaklni qaytarsa yetadi.

## Xavfsizlik
| Xavf | Himoya |
|---|---|
| Ixtiyoriy foydalanuvchi import qiladi | JWT Supabase Auth'da tekshiriladi + `question_importers` ro'yxati; `import_questions()` importerni qayta tekshiradi; `authenticated`/`anon` uni chaqira olmaydi (SQL testda) |
| To'g'ri javoblar oqib chiqadi | Kalitlar faqat `question_keys` ga (mijozga yopiq) yoziladi; hech bir javobda qaytarilmaydi |
| Frontend tekshiruviga ishonish | Server hammasini qayta tekshiradi; brauzer yuborgan `content_hash` rad etiladi (server o'zi hisoblaydi) |
| Katta/soxta fayl | Hajm haqiqiy baytlar bo'yicha; tur MIME ga emas, magic bytes ga qarab; DOCX'dan faqat `word/document.xml` ochiladi (zip-bomba chegarasi) |
| Bo'limlar aralashishi | Bitta so'rov = bitta bo'lim; fayl bo'limi tanlanganga teng; mavzu faqat shu bo'limniki (kompozit FK ham) |
| Takroriy | Fayl ichida, serverda preview'da va `unique(section_id, content_hash)` + `on conflict do nothing` |
| Yarim yozilgan savol | Har savol savepoint'da; xato bo'lsa savol, variantlar va kalit birga qaytariladi |
| Ichki xato matni | Foydalanuvchiga umumiy matn; tafsilot faqat server logida |

Standart rejim: bitta savol xato bersa, faqat u tushmaydi (hisobotda sabab). "Hammasi yoki hech narsa" belgisi: bitta xato = hech narsa yozilmaydi.

## Sinash
```bash
npm test                      # JS: tekshiruv, parserlar, handlerlar, UI (141 test)
npm run db:test               # SQL: RLS, baholash, import xavfsizligi (PostgreSQL 15+)
npm run db:test:contract      # JS<->SQL: namuna fayl import -> to'g'ri javob indekslari -> baholash (db:test dan keyin)
npx deno check supabase/functions/*/index.ts   # Edge Function turlari (Deno)
```
Test fayllari: `tests/fixtures/` (`make-fixtures.py` yaratadi).

## Sinalmagan joylar (halol hisobot)
- Haqiqiy Supabase loyihasida Edge Function deploy va JWT tekshiruvi (`supabase-deps.ts`): kod Deno'da tur tekshiruvidan o'tgan va parserlar Deno'da ishlagan, lekin `supabase-js` chaqiruvlari (`auth.getUser`, jadval so'rovlari, `rpc`) soxta emas, haqiqiy loyiha bilan hali sinalmagan.
- Haqiqiy OCR xizmati (Google Vision): faqat soxta javoblar bilan sinalgan.
- Brauzerda qo'lda (haqiqiy ekranda) tekshirish: UI faqat jsdom testlaridan o'tgan.
- Tezlik cheklovi (rate limit) yo'q: faqat importerlar kiradi, shuning uchun hozircha qo'shilmadi.

Birinchi haqiqiy sinov: 1) migratsiya, 2) o'zingizni importer qiling, 3) `format-example.json` ni `national` emas, `grade-8` ga import qiling (namuna mavzu yo'qligi uchun `topic` qatorini olib tashlang yoki `namuna-mavzu` ni `topics` ga qo'shing), 4) `question_keys` ni oddiy foydalanuvchi bilan o'qib ko'ring (permission denied bo'lishi kerak).
