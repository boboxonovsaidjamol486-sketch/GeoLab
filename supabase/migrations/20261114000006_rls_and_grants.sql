-- Phase 4 / 6: Row Level Security va huquqlar.
-- Printsip: "hammasi taqiqlangan, kerakli narsa alohida ruxsat etiladi".
--  1) RLS har bir jadvalda yoqiladi.
--  2) anon va authenticated rollaridan barcha huquq olinadi, so'ng faqat kerakli SELECT/INSERT/UPDATE (ustun darajasida) beriladi.
--     Ustun darajasidagi huquq muhim: foydalanuvchi o'z javobini yoza oladi, lekin is_correct/points_awarded ni yoza olmaydi.
--  3) Natija, urinish, test yaratish: faqat server funksiyalari (Phase 6, security definer) orqali.
--  4) (select auth.uid()) shaklida yoziladi: Postgres uni bir marta hisoblaydi (tezroq).

alter table public.subjects         enable row level security;
alter table public.grades           enable row level security;
alter table public.sections         enable row level security;
alter table public.topics           enable row level security;
alter table public.questions        enable row level security;
alter table public.question_options enable row level security;
alter table public.question_keys    enable row level security;
alter table public.tests            enable row level security;
alter table public.test_questions   enable row level security;
alter table public.attempts         enable row level security;
alter table public.answers          enable row level security;
alter table public.results          enable row level security;
alter table public.profiles         enable row level security;
alter table public.bookmarks        enable row level security;
alter table public.notifications    enable row level security;

-- Avval hammasini yopamiz (Supabase default holatda ochiq beradi), kelajakdagi jadvallarni ham.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
-- MUHIM: Postgres har bir yangi funksiyaga standart bo'yicha EXECUTE ni PUBLIC (hammaga) beradi. Bu global standart,
-- uni faqat "IN SCHEMA"siz buyruq olib tashlaydi (sxemaga xos buyruq uni olib tashlamaydi). Shunda keyingi migratsiyalarda
-- yaratilgan funksiyalar ham jimgina anon uchun ochilib qolmaydi; ruxsat har bir funksiyada aniq `grant` bilan beriladi.
alter default privileges revoke execute on functions from public;

-- ===== Kontent: faqat o'qish (kirgan foydalanuvchi) =====
grant select on public.subjects, public.grades, public.sections, public.topics to authenticated;
create policy subjects_read on public.subjects for select to authenticated using (true);
create policy grades_read   on public.grades   for select to authenticated using (true);
create policy sections_read on public.sections for select to authenticated using (is_active);
create policy topics_read   on public.topics   for select to authenticated using (true);

grant select on public.questions, public.question_options to authenticated;
create policy questions_read on public.questions for select to authenticated using (is_published);
create policy options_read on public.question_options for select to authenticated
  using (exists (select 1 from public.questions q where q.id = question_id and q.is_published));

-- question_keys: RLS yoqilgan, siyosat yo'q, huquq yo'q => oddiy foydalanuvchi uchun mavjud emas.

-- ===== Testlar =====
grant select on public.tests, public.test_questions to authenticated;
create policy tests_read on public.tests for select to authenticated
  using ((is_published and created_by is null) or created_by = (select auth.uid()));
create policy test_questions_read on public.test_questions for select to authenticated
  using (exists (select 1 from public.tests t where t.id = test_id)); -- tests siyosati ichki so'rovga ham qo'llanadi

-- ===== Urinishlar va natijalar: faqat o'zinikini o'qish; yozish faqat server orqali =====
grant select on public.attempts, public.results to authenticated;
create policy attempts_read on public.attempts for select to authenticated using (user_id = (select auth.uid()));
create policy results_read  on public.results  for select to authenticated using (user_id = (select auth.uid()));

-- ===== Javoblar: o'z urinishida, faqat davom etayotgan va muddati o'tmagan paytda yozish =====
grant select on public.answers to authenticated;
grant insert (attempt_id, question_id, response, is_flagged) on public.answers to authenticated;
grant update (response, is_flagged) on public.answers to authenticated;

create policy answers_read on public.answers for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = (select auth.uid())));

create policy answers_insert on public.answers for insert to authenticated
  with check (
    exists (select 1 from public.attempts a
            where a.id = attempt_id and a.user_id = (select auth.uid())
              and a.status = 'in_progress' and (a.deadline_at is null or now() < a.deadline_at))
    and exists (select 1 from public.attempts a join public.test_questions tq on tq.test_id = a.test_id
                where a.id = attempt_id and tq.question_id = answers.question_id)
  );

create policy answers_update on public.answers for update to authenticated
  using (exists (select 1 from public.attempts a
                 where a.id = attempt_id and a.user_id = (select auth.uid())
                   and a.status = 'in_progress' and (a.deadline_at is null or now() < a.deadline_at)))
  with check (exists (select 1 from public.attempts a
                      where a.id = attempt_id and a.user_id = (select auth.uid())
                        and a.status = 'in_progress' and (a.deadline_at is null or now() < a.deadline_at)));

-- ===== Profil =====
grant select on public.profiles to authenticated;
grant update (display_name, avatar_path, show_on_leaderboard) on public.profiles to authenticated;
create policy profiles_read   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ===== Belgilangan savollar =====
grant select, insert, delete on public.bookmarks to authenticated;
create policy bookmarks_read   on public.bookmarks for select to authenticated using (user_id = (select auth.uid()));
create policy bookmarks_insert on public.bookmarks for insert to authenticated with check (user_id = (select auth.uid()));
create policy bookmarks_delete on public.bookmarks for delete to authenticated using (user_id = (select auth.uid()));

-- ===== Bildirishnomalar: yaratish faqat server; foydalanuvchi o'qiydi, "o'qildi" deb belgilaydi, o'chiradi =====
grant select, delete on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
create policy notifications_read   on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
