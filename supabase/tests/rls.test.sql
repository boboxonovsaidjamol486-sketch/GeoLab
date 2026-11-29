\set ON_ERROR_STOP on
\o /dev/null
-- ===== Tayyorlash (superuser sifatida) =====
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ali@mail.uz', '{"full_name":"Ali"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'vali@mail.uz', '{}');
select t.is((select count(*) from public.sections) = 4, 'seed: 4 ta bo''lim bo''lishi kerak');
select t.is((select display_name from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'Ali', 'trigger: profil full_name dan');
select t.is((select display_name from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') = 'vali', 'trigger: profil email dan');

insert into public.topics (id, section_id, slug, title)
select '10000000-0000-0000-0000-000000000008', id, 'litosfera', 'Litosfera' from public.sections where slug = 'grade-8';
insert into public.questions (id, section_id, topic_id, type, body, content_hash, points)
select '20000000-0000-0000-0000-000000000001', s.id, '10000000-0000-0000-0000-000000000008', 'single_choice', 'Eng baland tog''?', 'h1', 2
from public.sections s where s.slug = 'grade-8';
insert into public.questions (id, section_id, type, body, content_hash)
select '20000000-0000-0000-0000-000000000002', s.id, 'single_choice', 'Boshqa savol', 'h2' from public.sections s where s.slug = 'grade-8';
insert into public.questions (id, section_id, type, body, content_hash)
select '20000000-0000-0000-0000-000000000009', s.id, 'single_choice', 'Milliy savol', 'h9' from public.sections s where s.slug = 'national';
insert into public.question_options (id, question_id, position, body) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 0, 'Everest'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 1, 'Hisor');
insert into public.question_keys (question_id, answer, explanation) values
  ('20000000-0000-0000-0000-000000000001', '{"option_id":"30000000-0000-0000-0000-000000000001"}', 'SIRLI TUSHUNTIRISH');

-- test + savollar
insert into public.tests (id, section_id, title, time_limit_seconds)
select '40000000-0000-0000-0000-000000000001', id, '8-sinf test 1', 600 from public.sections where slug = 'grade-8';
insert into public.test_questions (test_id, question_id, section_id, position)
select '40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', id, 1 from public.sections where slug = 'grade-8';
select t.is((select question_count = 1 and total_points = 2 from public.tests where id = '40000000-0000-0000-0000-000000000001'), 'trigger: test jami ball va savollar soni');

-- Ali: davom etayotgan urinish; Vali: boshqa urinish (superuser yaratadi, chunki foydalanuvchi o'zi urinish yarata olmaydi)
insert into public.attempts (id, user_id, test_id, section_id, attempt_no, deadline_at)
select '50000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', section_id, 1, now() + interval '10 min'
from public.tests where id = '40000000-0000-0000-0000-000000000001';
insert into public.attempts (id, user_id, test_id, section_id, attempt_no, deadline_at)
select '50000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', section_id, 1, now() + interval '10 min'
from public.tests where id = '40000000-0000-0000-0000-000000000001';
insert into public.notifications (id, user_id, title) values ('60000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Salom');

-- ===== Yaxlitlik (superuser, DB cheklovlari) =====
select t.expect_error($q$insert into public.questions (section_id, topic_id, type, body, content_hash)
  select s.id, '10000000-0000-0000-0000-000000000008', 'single_choice', 'x', 'h3' from public.sections s where s.slug = 'grade-9'$q$, 'questions_topic_fk');
select t.expect_error($q$insert into public.test_questions (test_id, question_id, section_id, position)
  select '40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000009', id, 2 from public.sections where slug = 'grade-8'$q$, 'foreign key');
select t.expect_error($q$insert into public.question_keys (question_id, answer) values ('20000000-0000-0000-0000-000000000002', '{"option_id":"30000000-0000-0000-0000-000000000001"}')$q$, 'does not belong');
select t.expect_error($q$insert into public.question_keys (question_id, answer) values ('20000000-0000-0000-0000-000000000009', '{}')$q$, 'option_id');
select t.expect_error($q$insert into public.questions (section_id, type, body, content_hash)
  select id, 'single_choice', 'dublikat', 'h1' from public.sections where slug = 'grade-8'$q$, 'duplicate key');
select t.expect_error($q$insert into public.attempts (user_id, test_id, section_id, attempt_no)
  select 'aaaaaaaa-0000-0000-0000-000000000001', id, section_id, 2 from public.tests$q$, 'attempts_one_active_uq');
select t.expect_error($q$insert into public.attempts (user_id, test_id, section_id, attempt_no, status, submitted_at)
  select 'aaaaaaaa-0000-0000-0000-000000000001', t.id, s.id, 5, 'submitted', now() from public.tests t, public.sections s where s.slug = 'national'$q$, 'foreign key');
select t.expect_error($q$insert into public.questions (section_id, type, body, content_hash, media_url)
  select id, 'image', 'rasmli', 'h5', 'http://x/y.png' from public.sections where slug = 'grade-8'$q$, 'media_alt');

-- ===== ANON: hech narsa ko'rmaydi =====
begin; set local role anon;
select t.expect_error('select * from public.sections', 'permission denied');
select t.expect_error('select * from public.questions', 'permission denied');
rollback;

-- ===== ALI (authenticated) =====
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select t.is((select count(*) from public.sections) = 4, 'Ali bo''limlarni ko''ra oladi');
select t.is((select count(*) from public.questions) = 3, 'Ali savollarni ko''ra oladi');
select t.is((select count(*) from public.question_options) = 2, 'Ali variantlarni ko''ra oladi');
select t.expect_error('select * from public.question_keys', 'permission denied');
select t.expect_error('select answer from public.question_keys', 'permission denied');
select t.expect_error('select is_correct from public.question_options', 'does not exist');
select t.is((select count(*) from public.profiles) = 1, 'Ali faqat o''z profilini ko''radi');
select t.is(t.affected($q$update public.profiles set display_name = 'Ali V' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$) = 1, 'Ali o''z profilini yangilaydi');
select t.is(t.affected($q$update public.profiles set display_name = 'Hack' where id = 'bbbbbbbb-0000-0000-0000-000000000002'$q$) = 0, 'Ali boshqa profilni yangilay olmaydi');
select t.expect_error($q$update public.profiles set id = gen_random_uuid() where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$, 'permission denied');
select t.expect_error($q$insert into public.profiles (id, display_name) values (gen_random_uuid(), 'x')$q$, 'permission denied');

-- urinish va natijalar
select t.is((select count(*) from public.attempts) = 1, 'Ali faqat o''z urinishini ko''radi');
select t.expect_error($q$insert into public.attempts (user_id, test_id, section_id, attempt_no) select auth.uid(), id, section_id, 9 from public.tests$q$, 'permission denied');
select t.expect_error($q$insert into public.results (attempt_id, user_id, section_id, score, max_score) select id, user_id, section_id, 100, 100 from public.attempts$q$, 'permission denied');
select t.expect_error($q$insert into public.tests (section_id, title) select id, 'soxta' from public.sections limit 1$q$, 'permission denied');
select t.expect_error($q$update public.questions set body = 'buzildi'$q$, 'permission denied');

-- javoblar
select t.is(t.affected($q$insert into public.answers (attempt_id, question_id, response) values ('50000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', '{"option_id":"30000000-0000-0000-0000-000000000002"}')$q$) = 1, 'Ali o''z urinishiga javob yozadi');
select t.is(t.affected($q$update public.answers set response = '{"option_id":"30000000-0000-0000-0000-000000000001"}', is_flagged = true where attempt_id = '50000000-0000-0000-0000-00000000000a'$q$) = 1, 'Ali javobini o''zgartiradi');
select t.expect_error($q$update public.answers set is_correct = true$q$, 'permission denied');
select t.expect_error($q$update public.answers set points_awarded = 99$q$, 'permission denied');
select t.expect_error($q$insert into public.answers (attempt_id, question_id, is_correct) values ('50000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', true)$q$, 'permission denied');
select t.expect_error($q$insert into public.answers (attempt_id, question_id) values ('50000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002')$q$, 'row-level security');   -- savol testda yo'q
select t.expect_error($q$insert into public.answers (attempt_id, question_id) values ('50000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001')$q$, 'row-level security');   -- Valining urinishi
select t.expect_error($q$insert into public.answers (attempt_id, question_id, response) values ('50000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', to_jsonb(repeat('x', 30000)))$q$, 'violates');

-- belgilanganlar
select t.is(t.affected($q$insert into public.bookmarks (question_id) values ('20000000-0000-0000-0000-000000000001')$q$) = 1, 'Ali savolni belgilaydi (user_id default auth.uid())');
select t.expect_error($q$insert into public.bookmarks (user_id, question_id) values ('bbbbbbbb-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002')$q$, 'row-level security');

-- bildirishnomalar
select t.is(t.affected($q$update public.notifications set is_read = true$q$) = 1, 'Ali bildirishnomani o''qilgan deb belgilaydi');
select t.expect_error($q$update public.notifications set title = 'o''zgardi'$q$, 'permission denied');
select t.expect_error($q$insert into public.notifications (user_id, title) values (auth.uid(), 'o''zimga')$q$, 'permission denied');
rollback;

-- ===== VALI: Alining ma'lumotlarini ko'rmaydi =====
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
select t.is((select count(*) from public.attempts) = 1 and (select user_id from public.attempts) = 'bbbbbbbb-0000-0000-0000-000000000002', 'Vali faqat o''z urinishini ko''radi');
select t.is((select count(*) from public.answers) = 0, 'Vali Alining javoblarini ko''rmaydi');
select t.is((select count(*) from public.bookmarks) = 0, 'Vali Alining belgilanganlarini ko''rmaydi');
select t.is((select count(*) from public.notifications) = 0, 'Vali Alining bildirishnomalarini ko''rmaydi');
select t.is(t.affected($q$delete from public.notifications$q$) = 0, 'Vali Alining bildirishnomasini o''chira olmaydi');
rollback;

-- ===== Muddat tugagan / topshirilgan urinish: javob yozib bo'lmaydi =====
update public.attempts set deadline_at = now() - interval '1 min' where id = '50000000-0000-0000-0000-00000000000a';
begin; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select t.expect_error($q$insert into public.answers (attempt_id, question_id) values ('50000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001')$q$, 'row-level security');
rollback;

update public.attempts set deadline_at = now() + interval '5 min' where id = '50000000-0000-0000-0000-00000000000a';
insert into public.answers (attempt_id, question_id, response) values ('50000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', '{"option_id":"x"}');
update public.attempts set status = 'submitted', submitted_at = now() where id = '50000000-0000-0000-0000-00000000000a';
begin; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select t.is(t.affected($q$update public.answers set response = '{"option_id":"y"}'$q$) = 0, 'topshirilgan urinishda javobni o''zgartirib bo''lmaydi');
rollback;

\o
-- ===== Qo'riqchi: funksiyalarga ruxsat ro'yxati. Kelajakda yangi funksiya tasodifan ochiq qolsa, shu test yiqiladi. =====
select t.is(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                        where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
            'anon public sxemadagi HECH BIR funksiyani chaqira olmaydi');
select t.is((select coalesce(array_agg(p.proname::text order by p.proname), '{}') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute'))
            = array['analytics_overview','analytics_progress','analytics_section','create_mixed_test','get_attempt','get_attempt_review',
                    'list_mistakes','save_answers','start_attempt','submit_attempt'],
            'authenticated faqat ruxsat etilgan 10 ta funksiyani chaqira oladi (ichki va trigger funksiyalar yopiq)');
\o
\echo 'HAMMA RLS TESTLARI O''TDI'
