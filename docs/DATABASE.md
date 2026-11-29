# Baza arxitekturasi va xavfsizlik (Phase 4)

Migratsiyalar `supabase/migrations/` da, nomlari tartibni belgilaydi (1 dan 6 gacha).

## Jadvallar

```mermaid
erDiagram
  subjects ||--o{ sections : has
  grades ||--o{ sections : has
  sections ||--o{ topics : has
  sections ||--o{ questions : has
  topics ||--o{ questions : groups
  questions ||--o{ question_options : has
  questions ||--|| question_keys : "maxfiy javob"
  sections ||--o{ tests : has
  tests ||--o{ test_questions : contains
  questions ||--o{ test_questions : used_in
  tests ||--o{ attempts : taken_as
  attempts ||--o{ answers : has
  attempts ||--|| results : produces
  questions ||--o{ bookmarks : saved_in
```
Qo'shimcha: `profiles`, `notifications`. Vaqt kelsa: `daily_challenges` (Phase 9), `question_imports` (Phase 8).

## Asosiy qarorlar (nima uchun)

1. **To'g'ri javob va tushuntirish alohida jadvalda (`question_keys`).** Agar `questions` ga `correct_answer` ustuni qo'yilsa, brauzer konsolida har kim `select *` bilan hamma javoblarni oladi. `question_keys` da RLS yoqilgan, siyosat ham, huquq ham yo'q, shuning uchun oddiy foydalanuvchi uchun u mavjud emas. Tekshirish Phase 6 da `security definer` funksiya ichida bo'ladi.
2. **Variantlarda "to'g'ri" belgisi yo'q.** Xuddi shu sabab. To'g'ri variant `question_keys.answer` da id bilan saqlanadi.
3. **Javob shakli savol turiga qarab (`jsonb`) va trigger tekshiradi.** 8 ta tur uchun 8 ta jadval o'rniga bitta moslashuvchan ustun. Noto'g'ri shakl (masalan, boshqa savolning varianti) bazaga kirmaydi. Shakllar `migrations/…0003` boshidagi izohda.
4. **Bo'limlar mustaqilligi DB darajasida.** Kompozit FK lar: savol mavzusi o'sha bo'limniki; testdagi savol test bilan bir bo'limda; urinish va natija bo'limi testniki bilan bir xil. 8-sinf savoli Milliy sertifikat testiga tushishi texnik jihatdan mumkin emas.
5. **Natijani foydalanuvchi yoza olmaydi.** `attempts`, `results`, `tests`, `notifications` ga INSERT huquqi yo'q: ular faqat server funksiyalari orqali yaratiladi. `answers` da foydalanuvchi faqat `response` va `is_flagged` ni yozadi (ustun darajasidagi huquq); `is_correct` va `points_awarded` ni yozolmaydi.
6. **Vaqt limiti serverda.** `attempts.deadline_at` va `answers` siyosati `now()` ni tekshiradi: muddat o'tgach yoki urinish topshirilgach yozish rad etiladi. Brauzer soatini o'zgartirib bo'lmaydi.
7. **Davom ettirish.** Bir foydalanuvchi bir testda faqat bitta `in_progress` urinishga ega (partial unique index). Sahifa yangilansa, shu urinish va uning `answers` qatorlari topiladi.
8. **Long answer.** `grading = 'pending_review'` va `results.pending_review_count` orqali avtomatik baholanganlar va kutilayotganlar ajratiladi.
9. **Takroriy savol.** `unique (section_id, content_hash)`: import tizimi (Phase 8) normallashtirilgan matn xeshini yozadi, dublikat DB darajasida rad etiladi.
10. **Huquqlar "hammasini yop, keraklisini och".** Supabase default holatda jadvallarni ochiq beradi, migratsiya 6 ularni yopadi va `alter default privileges` bilan kelajakdagi jadvallarni ham yopiq qiladi. Funksiyalar uchun ham: Postgres yangi funksiyani standart bo'yicha hammaga ochadi, buni faqat `alter default privileges revoke execute on functions from public` (sxemasiz) yopadi. `rls.test.sql` funksiyalar ruxsat ro'yxatini tekshiradi.
11. **Profil triggeri.** `auth.users` ga qator qo'shilganda `profiles` avtomatik yaratiladi.
12. **Ball nusxasi.** `test_questions.points` savol balini test tuzilgan paytda nusxalaydi; keyin savol bali o'zgarsa eski natijalar buzilmaydi.

## Sinash (haqiqiy Supabase'siz)
`supabase/tests/run.sh` toza PostgreSQL'da Supabase'ni taqlid qiladi (`00_supabase_shim.sql`), 6 ta migratsiyani qo'llaydi va `rls.test.sql` dagi ~50 ta tekshiruvni ishlatadi: anon hech narsa ko'rmaydi; foydalanuvchi faqat o'zinikini ko'radi; kalitlar yopiq; soxta natija yozib bo'lmaydi; muddat o'tgach javob yozib bo'lmaydi; bo'limlararo aralashma rad etiladi.
Testlarning o'zi ham tekshirilgan: maxfiy jadvalga ataylab ruxsat berilganda test yiqiladi.

```bash
su postgres -c "bash supabase/tests/run.sh"
```

## Haqiqiy Supabase'ga qo'llash
1. Supabase CLI bilan: `supabase link --project-ref <ref>` so'ng `supabase db push`. Yoki Dashboard → SQL Editor da 1 dan 6 gacha ketma-ket ishga tushiring.
2. `00_supabase_shim.sql` ni Supabase'ga **yubormang** (u faqat lokal sinov uchun).
3. Keyin Dashboard → Advisors → Security bo'limini oching: ogohlantirish bo'lmasligi kerak.
4. Eslatma: sinov oddiy PostgreSQL 16 da taqlid bilan o'tgan; Supabase'ga qo'llagandan keyin 3-qadam va Phase 3 sinovi (ro'yxatdan o'tish → `profiles` qatori paydo bo'lishi) haqiqiy tasdiq bo'ladi.

## Phase 8 (migratsiya 10)
`question_importers` (kim import qila oladi), `question_imports` (jurnal), `import_questions()` (faqat `service_role`). Uchalasi mijozga yopiq; `rls.test.sql` dagi 10 funksiyalik ruxsat ro'yxati o'zgarmagan. Batafsil: `docs/IMPORT.md`.

## Keyingi migratsiyalar
- `…0007_grading_functions`: javob tekshirish (Phase 5). `…0008_test_engine`: test funksiyalari (Phase 6, `docs/TEST_ENGINE.md`). `…0009_analytics`: tahlil funksiyalari (Phase 7, `docs/ANALYTICS.md`).
- Phase 6-7 davomida jadvallarga qo'shilgan: `tests.topic_id`, `results.pending_points` (aniqlik kutilayotgan ballni hisobga olmasligi uchun). Hech narsa Supabase'ga qo'llanmaganligi uchun ular to'g'ridan-to'g'ri asosiy migratsiyalarga kiritilgan.

## Hali yo'q (keyingi bosqichlar)
- Reyting funksiyasi (boshqalarning ismini xavfsiz ko'rsatish): Phase 9.
- Rasm saqlash (Storage bucket va siyosatlari): Phase 5/8.
