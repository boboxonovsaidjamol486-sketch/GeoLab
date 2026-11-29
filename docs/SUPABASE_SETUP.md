# Supabase sozlash (Phase 3)

1. supabase.com da yangi loyiha yarating.
2. **Project Settings → API**: `Project URL` va `anon public` kalitni `src/config/env.js` ga yozing. `service_role` kalitini hech qayerga yozmang.
3. **Authentication → Providers → Email**: yoqilgan bo'lsin; **Confirm email** yoqilgan bo'lsin (talab: email tasdiqlash).
4. **Authentication → URL Configuration**: `Site URL` = ilova manzili (lokal: `http://localhost:8080/`, keyin Cloudflare Pages manzili). `Redirect URLs` ga ikkalasini ham qo'shing. Bu bo'lmasa tasdiqlash va tiklash havolalari ishlamaydi.
5. **Authentication → Providers → Email → Minimum password length**: 8 qiling (frontend ham 8 talab qiladi, lekin server chegarasi asosiy).
6. Sinov: ro'yxatdan o'ting → pochtadagi havolani bosing → kiring → Profil → chiqing → "Parolni unutdingizmi" orqali tiklang.

Eslatma: Phase 3 da ism `user_metadata` da saqlanadi. Phase 4 da `profiles` jadvali yaratiladi va trigger orqali to'ldiriladi.
