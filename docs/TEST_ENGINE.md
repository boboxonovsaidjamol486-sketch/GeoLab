# Test mexanizmi (Phase 6)

## Oqim
```
Testlar ro'yxati ──start_attempt──▶ #/attempt/<id> ──save_answers (paketli)──▶ submit_attempt ──▶ #/attempt/<id>/result
      (RLS: o'qish)                    get_attempt                              (baholash serverda)    get_attempt_review
```
Hamma muhim qoida SQL funksiyalarida (`supabase/migrations/…0008_test_engine.sql`). Brauzer faqat ko'rsatadi va javobni yuboradi.

## Server funksiyalari
| Funksiya | Vazifasi |
|---|---|
| `start_attempt(test)` | Urinish boshlaydi. Davom etayotgani bo'lsa **o'shani** qaytaradi (`resumed: true`). Muddati o'tganini yopib, yangisini ochadi. |
| `get_attempt(attempt)` | Savollar, variantlar, saqlangan javoblar, **server vaqti**. To'g'ri javob va tushuntirish yo'q (testda tekshiriladi). |
| `save_answers(attempt, items)` | Javoblarni paketli saqlaydi. Muddat (+30 s) o'tgan bo'lsa `closed: true` qaytaradi. |
| `submit_attempt(attempt, items?)` | Oxirgi javoblarni saqlaydi, baholaydi, natijani yozadi. Qayta chaqirilsa o'sha natijani qaytaradi. |
| `get_attempt_review(attempt)` | Faqat topshirilgandan keyin: to'g'ri javob, tushuntirish, har savol bahosi. |
| `create_mixed_test(...)` | Aralash test / vaqtli imtihon: savollarni server tanlaydi (faqat javob kaliti bor savollar). Sutkasiga 50 tagacha. |

`items` elementi har doim to'liq holat: `{question_id, response, is_flagged}` (faqat belgi yuborilsa ham javob o'chib ketmasligi uchun).

## Qarorlar (nima uchun)
1. **Vaqt serverda.** `deadline_at = boshlangan payt + limit` bazada. Brauzer taymeri faqat ko'rsatadi: u server soati bilan farqni (offset) yuklanganda bir marta o'lchaydi, shuning uchun qurilma soatini o'zgartirib vaqtni uzaytirib bo'lmaydi.
2. **30 soniya "tarmoq kechikishi" (grace).** Taymer 0 ga yetganda brauzer avtomatik topshiradi; so'rov biroz kechiksa ham javoblar yo'qolmasin. 30 s dan keyin kelgan javoblar e'tiborga olinmaydi.
3. **Avto-topshirish ikki joyda.** Brauzer taymer tugaganda topshiradi; brauzer yopilgan bo'lsa ham keyingi `get_attempt` / `start_attempt` / `save_answers` muddati o'tgan urinishni o'zi yopadi (`expired`, sarflangan vaqt limit bilan cheklanadi).
4. **Javoblar yo'qolmasligi (3 qatlam).** (a) Har o'zgarish darhol qurilma xotirasiga yoziladi; (b) 0,8 s dan keyin serverga yuboriladi; (c) internet bo'lmasa navbatda qoladi, 1-2-4…30 s oralig'ida qayta uriniladi, `online` hodisasida darhol; sahifa yangilansa tiklanadi. Brauzer yopilayotganda yuborilmagan javob bo'lsa ogohlantiradi.
5. **Bir vaqtda bitta urinish.** Ikkinchi tabda ochilsa ham bir xil urinish qaytadi (partial unique index + `unique_violation` ushlanadi).
6. **Qisman ball yo'q.** To'liq to'g'ri = to'liq ball. Javobsiz savol uchun ham qator yaratiladi (tahlilda ko'rinsin).
7. **Kaliti yo'q savol jimgina 0 olmaydi.** Ma'lumot xatosi bo'lsa `pending_review` bo'ladi.
8. **Urinishlar tarixi.** Har bir urinish `attempts` da `attempt_no` bilan saqlanadi; natija `results` da.
9. **Xato kodlari** `geo:<kod>` ko'rinishida; mijoz `utils/geo-errors.js` orqali o'zbekchaga o'giradi.

## Mijoz tuzilmasi
- `modules/test-engine/attempt-state.js`: holat (navigatsiya, javob, belgi). DOM'siz.
- `modules/test-engine/timer.js`: server vaqtiga asoslangan hisob.
- `modules/test-engine/sync.js`: uzilishga chidamli saqlash navbati.
- `modules/test-engine/review.js`: natijani o'qiladigan matnga aylantirish.
- `pages/tests-tab.js`, `pages/attempt.js`, `pages/result.js`: sahifalar (bog'liqliklar `deps` orqali beriladi, shuning uchun jsdom'da to'liq sinalgan).

## Sinov
- SQL (`npm run db:test`): to'liq oqim: boshlash, davom ettirish, boshqa foydalanuvchi kira olmasligi, maxfiy ma'lumot oshkor bo'lmasligi, baholash, idempotentlik, muddat/grace/expired, aralash test, sutkalik limit.
- JS (`npm test`): holat, taymer, navbat (uzilish/tiklash/poyga), sahifalar (jsdom).
- Testlarning o'zi mutatsiya bilan tekshirilgan: maxfiy ma'lumotni ataylab oshkor qilganda yoki grace'ni olib tashlaganda test yiqiladi.

## Hali yo'q
- Variantlarni aralashtirish (hozir `position` tartibida).
- Aralash test / vaqtli imtihon yaratish **formasi**: server funksiyasi tayyor, UI Phase 9 da.
- Dashboard va tahlil hali natijalardan o'qimaydi: Phase 7.
- Hammasi haqiqiy Supabase'da hali sinalmagan (kalitlar kerak). Ayniqsa: `listTests` dagi PostgREST embed (`topics(title)`, `sections!inner`) va `rpc` parametrlari. RPC nomlari SQL bilan avtomatik tekshirilgan, embed esa yo'q.
