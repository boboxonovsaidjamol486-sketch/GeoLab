# Arxitektura va texnik qarorlar (Phase 1)

## 1. Nega build vositasi (Vite) yo'q?
Siz Vanilla JS so'radingiz. Brauzer ES modullarni o'zi tushunadi, shuning uchun `import` bilan modulli kod yozamiz va Cloudflare Pages shu papkani to'g'ridan-to'g'ri chop etadi. Afzallik: oddiy, o'rganish oson. Kamchilik: minifikatsiya yo'q. Keyin kerak bo'lsa Vite qo'shish oson, kod o'zgarmaydi.

## 2. Papkalar
- `src/config`: bo'limlar (`sections.js`) va public sozlamalar (`env.js`).
- `src/styles`: `tokens.css` (ranglar, o'lchamlar), `base.css` (reset, tipografiya), `components.css` (tugma, karta va h.k.).
- `src/components`: qayta ishlatiladigan UI bo'laklari (hozir `shell.js`).
- `src/pages`: har bir marshrut uchun bitta sahifa funksiyasi.
- `src/services`: Supabase bilan gaplashadigan yagona qatlam (Phase 3 dan).
- `src/modules`: mustaqil mantiq (router, theme; keyin test engine).
- `src/utils`: kichik yordamchilar.
- `supabase/migrations`, `supabase/functions`: SQL va Edge Functions.
- `data/questions`: savol JSON fayllari. `docs`: hujjatlar.

Qoida: sahifalar bazaga to'g'ridan-to'g'ri murojaat qilmaydi, faqat `services` orqali. Shunda baza o'zgarsa, bitta joy o'zgaradi.

## 3. Bo'limlar mustaqilligi
`sections.js` dagi `slug` (grade-8, grade-9, grade-10, national) keyin `sections` jadvalida bo'ladi. Mavzu, savol, test, urinish jadvallari `section_id` bilan bog'lanadi, shuning uchun 8-sinf natijasi Milliy sertifikatga aralashmaydi, 11-sinf esa yangi qator qo'shish bilan paydo bo'ladi. Umumiy dashboard shu jadvallarni `section_id` bo'yicha guruhlab yig'adi.

## 4. Router
Hash router (`#/dashboard`). Sabab: Cloudflare Pages'da server qayta yo'naltirish sozlamasi talab qilmaydi. Router sahifa almashganda fokusni asosiy kontentga o'tkazadi (ekran o'qiydiganlar uchun).

## 5. Xavfsizlik asoslari (hozirdan)
- DOM yordamchisi `h()` matnni `textContent` orqali qo'yadi, `innerHTML` ishlatilmaydi: XSS xavfi kamayadi.
- `anon key` public, himoyani RLS beradi (Phase 4). `service_role` faqat Edge Function ichida.
- To'g'ri javoblar `questions` jadvalida alohida, oddiy foydalanuvchi o'qiy olmaydigan qilib saqlanadi; tekshiruv RPC/Edge Function'da (Phase 4-6).

## 6. Dizayn tizimi
- Yo'nalish: chuqur dengiz-navy fon, kartografik firuza (asosiy), kontur-amber (ikkinchi). Bu geografiya xaritasi va okean mavzusiga mos va odatiy "binafsha gradient" ko'rinishidan farq qiladi.
- Shrift: Onest, bitta oila (o'zbek lotin belgilari, jumladan o‘ va g‘ yaxshi chiqadi).
- Tokenlar `tokens.css` da; dark/light faqat o'zgaruvchilarni almashtiradi. Tanlov `localStorage` da.
- Glassmorphism faqat sidebar'da (me'yorda). Animatsiya: faqat hover/holat o'zgarishi; `prefers-reduced-motion` hurmat qilinadi.
- Kirish: klaviatura fokusi ko'rinadi, "skip link", kontrast tekshirilgan ranglar.
- Rang bir o'zi ma'no tashimaydi: bo'lim kartalari matn bilan ham ajraladi.

## 7. Keyingi phase
Phase 2: dashboard va navigatsiyani to'ldirish. Phase 3 uchun mendan **Supabase URL va anon key** kerak bo'ladi (service_role kerak emas).
