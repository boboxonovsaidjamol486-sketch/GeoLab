\set ON_ERROR_STOP on
\o /dev/null
-- ===== Tayyorlash (superuser) =====
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@mail.uz'), ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@mail.uz');
insert into public.topics (id, section_id, slug, title) select 'e0000000-0000-0000-0000-000000000001', id, 'mavzu-1', 'Mavzu 1' from public.sections where slug = 'grade-8';

-- 8 tur uchun savollar. Savol id: e1..., variant id: e2<savol><variant>
insert into public.questions (id, section_id, type, body, content_hash, points)
select ('e1000000-0000-0000-0000-00000000000' || v.n)::uuid, s.id, v.type::public.question_type, 'Savol ' || v.n, 'hash' || v.n, v.points
from public.sections s, (values (1,'single_choice',1),(2,'multiple_choice',2),(3,'true_false',1),(4,'short_answer',1),(5,'numerical',2),(6,'long_answer',3),(7,'matching',2),(8,'image',1)) v(n,type,points)
where s.slug = 'grade-8';
update public.questions set topic_id = 'e0000000-0000-0000-0000-000000000001' where id = 'e1000000-0000-0000-0000-000000000001';
update public.questions set media_url = 'https://x/y.png', media_alt = 'tavsif' where id = 'e1000000-0000-0000-0000-000000000008';
-- kalitsiz savol (ma'lumot xatosi simulyatsiyasi) va boshqa bo'lim savoli
insert into public.questions (id, section_id, type, body, content_hash) select 'e1000000-0000-0000-0000-000000000009', id, 'single_choice', 'Kalitsiz', 'hash9' from public.sections where slug = 'grade-8';
insert into public.questions (id, section_id, type, body, content_hash) select 'e1000000-0000-0000-0000-00000000000f', id, 'single_choice', 'Milliy', 'hashf' from public.sections where slug = 'national';

insert into public.question_options (id, question_id, side, position, body) values
 ('e2100000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000001',null,0,'A'),
 ('e2100000-0000-0000-0000-000000000002','e1000000-0000-0000-0000-000000000001',null,1,'B'),
 ('e2200000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000002',null,0,'A'),
 ('e2200000-0000-0000-0000-000000000002','e1000000-0000-0000-0000-000000000002',null,1,'B'),
 ('e2200000-0000-0000-0000-000000000003','e1000000-0000-0000-0000-000000000002',null,2,'C'),
 ('e2300000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000003',null,0,'To''g''ri'),
 ('e2300000-0000-0000-0000-000000000002','e1000000-0000-0000-0000-000000000003',null,1,'Noto''g''ri'),
 ('e2700000-0000-0000-0000-00000000000a','e1000000-0000-0000-0000-000000000007','left',0,'L1'),
 ('e2700000-0000-0000-0000-00000000000b','e1000000-0000-0000-0000-000000000007','left',1,'L2'),
 ('e2700000-0000-0000-0000-00000000000c','e1000000-0000-0000-0000-000000000007','right',0,'R1'),
 ('e2700000-0000-0000-0000-00000000000d','e1000000-0000-0000-0000-000000000007','right',1,'R2'),
 ('e2800000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000008',null,0,'A'),
 ('e2800000-0000-0000-0000-000000000002','e1000000-0000-0000-0000-000000000008',null,1,'B'),
 ('e2900000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000009',null,0,'A');
insert into public.question_keys (question_id, answer, explanation) values
 ('e1000000-0000-0000-0000-000000000001','{"option_id":"e2100000-0000-0000-0000-000000000001"}','SIRLI-TUSHUNTIRISH-1'),
 ('e1000000-0000-0000-0000-000000000002','{"option_ids":["e2200000-0000-0000-0000-000000000001","e2200000-0000-0000-0000-000000000003"]}','SIRLI-TUSHUNTIRISH-2'),
 ('e1000000-0000-0000-0000-000000000003','{"option_id":"e2300000-0000-0000-0000-000000000001"}',null),
 ('e1000000-0000-0000-0000-000000000004','{"accepted":["Toshkent"]}',null),
 ('e1000000-0000-0000-0000-000000000005','{"value":10,"tolerance":0.5}',null),
 ('e1000000-0000-0000-0000-000000000006','{}',null),
 ('e1000000-0000-0000-0000-000000000007','{"pairs":{"e2700000-0000-0000-0000-00000000000a":"e2700000-0000-0000-0000-00000000000d","e2700000-0000-0000-0000-00000000000b":"e2700000-0000-0000-0000-00000000000c"}}',null),
 ('e1000000-0000-0000-0000-000000000008','{"option_id":"e2800000-0000-0000-0000-000000000002"}',null);

-- Test: 8 ta savol, 10 daqiqa. Umumiy ball 1+2+1+1+2+3+2+1 = 13
insert into public.tests (id, section_id, title, time_limit_seconds) select 'e3000000-0000-0000-0000-000000000001', id, 'Sinov testi', 600 from public.sections where slug = 'grade-8';
insert into public.test_questions (test_id, question_id, section_id, position)
select 'e3000000-0000-0000-0000-000000000001', ('e1000000-0000-0000-0000-00000000000' || n)::uuid, s.id, n from public.sections s, generate_series(1,8) n where s.slug = 'grade-8';
-- Vaqtsiz test (1 savol) va bo'sh test va nashr qilinmagan test
insert into public.tests (id, section_id, title) select 'e3000000-0000-0000-0000-000000000002', id, 'Vaqtsiz' from public.sections where slug = 'grade-8';
insert into public.test_questions (test_id, question_id, section_id, position) select 'e3000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000001', id, 1 from public.sections where slug = 'grade-8';
insert into public.tests (id, section_id, title) select 'e3000000-0000-0000-0000-000000000003', id, 'Bo''sh' from public.sections where slug = 'grade-8';
insert into public.tests (id, section_id, title, is_published) select 'e3000000-0000-0000-0000-000000000004', id, 'Yashirin', false from public.sections where slug = 'grade-8';
insert into public.test_questions (test_id, question_id, section_id, position) select 'e3000000-0000-0000-0000-000000000004', 'e1000000-0000-0000-0000-000000000001', id, 1 from public.sections where slug = 'grade-8';

-- ===== Ruxsatlar =====
set role anon;
select t.expect_error($q$select public.start_attempt('e3000000-0000-0000-0000-000000000001')$q$, 'permission denied');
reset role;
set role authenticated;
select set_config('request.jwt.claims', '', false);
select t.expect_error($q$select public.start_attempt('e3000000-0000-0000-0000-000000000001')$q$, 'geo:not_authenticated');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a"}', false);
select t.expect_error($q$select public._finalize_attempt(gen_random_uuid(), 'submitted')$q$, 'permission denied');
select t.expect_error($q$select public._upsert_answers(gen_random_uuid(), gen_random_uuid(), '[]')$q$, 'permission denied');

-- ===== A: boshlash va davom ettirish =====
select t.expect_error($q$select public.start_attempt(gen_random_uuid())$q$, 'geo:test_not_found');
select t.expect_error($q$select public.start_attempt('e3000000-0000-0000-0000-000000000004')$q$, 'geo:test_not_found');   -- nashr qilinmagan
select t.expect_error($q$select public.start_attempt('e3000000-0000-0000-0000-000000000003')$q$, 'geo:test_empty');
select (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as aid \gset
select t.is((public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'attempt_id') = :'aid' and (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'resumed')::boolean, 'start_attempt: ikkinchi chaqiruv shu urinishni davom ettiradi');
reset role;
select t.is((select count(*) from public.attempts) = 1, 'bitta urinish yaratilgan');
select t.is((select deadline_at - started_at from public.attempts) = interval '600 seconds', 'deadline = start + limit (server vaqti)');
set role authenticated;

-- ===== get_attempt: maxfiy ma'lumot chiqmaydi =====
select public.get_attempt(:'aid') as payload \gset
select t.is(jsonb_array_length(:'payload'::jsonb -> 'questions') = 8, 'get_attempt: 8 ta savol');
select t.is((:'payload'::jsonb -> 'questions' -> 0 ->> 'position') = '1' and (:'payload'::jsonb -> 'questions' -> 7 ->> 'position') = '8', 'get_attempt: tartib bo''yicha');
select t.is(:'payload'::jsonb #>> '{attempt,status}' = 'in_progress' and (:'payload'::jsonb #>> '{attempt,server_now}') is not null, 'get_attempt: holat va server vaqti');
select t.is(jsonb_array_length(:'payload'::jsonb -> 'questions' -> 6 -> 'options') = 4, 'get_attempt: matching variantlari');
select t.is(:'payload' not ilike '%SIRLI%' and :'payload' not ilike '%explanation%' and :'payload' not ilike '%correct%' and :'payload' not ilike '%accepted%' and :'payload' not ilike '%tolerance%', 'get_attempt: kalit, tushuntirish, to''g''ri javob oshkor bo''lmaydi');
select t.is(:'payload'::jsonb -> 'answers' = '{}'::jsonb, 'get_attempt: boshida javoblar yo''q');

-- ===== B: boshqaning urinishiga kira olmaydi =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b"}', false);
select t.expect_error(format($q$select public.get_attempt(%L)$q$, :'aid'), 'geo:attempt_not_found');
select t.expect_error(format($q$select public.save_answers(%L, '[]')$q$, :'aid'), 'geo:attempt_not_found');
select t.expect_error(format($q$select public.submit_attempt(%L)$q$, :'aid'), 'geo:attempt_not_found');
select t.expect_error(format($q$select public.get_attempt_review(%L)$q$, :'aid'), 'geo:attempt_not_found');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a"}', false);

-- ===== save_answers =====
select t.expect_error(format($q$select public.save_answers(%L, '{"x":1}')$q$, :'aid'), 'geo:bad_payload');
select t.expect_error(format($q$select public.save_answers(%L, '[{"question_id":"e1000000-0000-0000-0000-000000000001","response":null}]')$q$, :'aid'), 'geo:bad_payload');  -- is_flagged yo'q
select t.is((public.save_answers(:'aid', '[
  {"question_id":"e1000000-0000-0000-0000-000000000001","response":{"option_id":"e2100000-0000-0000-0000-000000000002"},"is_flagged":true},
  {"question_id":"e1000000-0000-0000-0000-000000000004","response":{"text":"  toshkent "},"is_flagged":false},
  {"question_id":"e1000000-0000-0000-0000-00000000000f","response":{"option_id":"x"},"is_flagged":false}]') ->> 'saved') = '2', 'save_answers: testda yo''q savol e''tiborga olinmaydi (2 ta saqlandi)');
select public.get_attempt(:'aid') as payload \gset
select t.is((:'payload'::jsonb -> 'answers' -> 'e1000000-0000-0000-0000-000000000001' ->> 'is_flagged') = 'true', 'saqlangan belgi qaytadi (sahifa yangilansa yo''qolmaydi)');
select t.is((:'payload'::jsonb -> 'answers' -> 'e1000000-0000-0000-0000-000000000004' #>> '{response,text}') = '  toshkent ', 'saqlangan javob qaytadi');
-- qayta yozish (oxirgisi yutadi)
select t.is((public.save_answers(:'aid', '[{"question_id":"e1000000-0000-0000-0000-000000000001","response":{"option_id":"e2100000-0000-0000-0000-000000000001"},"is_flagged":false}]') ->> 'saved') = '1', 'save_answers: qayta yozish');

-- ===== submit_attempt: baholash =====
select t.is((public.submit_attempt(:'aid', '[
  {"question_id":"e1000000-0000-0000-0000-000000000002","response":{"option_ids":["e2200000-0000-0000-0000-000000000003","e2200000-0000-0000-0000-000000000001"]},"is_flagged":false},
  {"question_id":"e1000000-0000-0000-0000-000000000003","response":{"option_id":"e2300000-0000-0000-0000-000000000002"},"is_flagged":false},
  {"question_id":"e1000000-0000-0000-0000-000000000005","response":{"text":"10,3"},"is_flagged":false},
  {"question_id":"e1000000-0000-0000-0000-000000000006","response":{"text":"Batafsil javob"},"is_flagged":false},
  {"question_id":"e1000000-0000-0000-0000-000000000007","response":{"pairs":{"e2700000-0000-0000-0000-00000000000a":"e2700000-0000-0000-0000-00000000000d","e2700000-0000-0000-0000-00000000000b":"e2700000-0000-0000-0000-00000000000d"}},"is_flagged":false}]') ->> 'status') = 'submitted', 'submit: holat submitted');
reset role;
-- Kutilgan: q1 to'g'ri(1) q2 to'g'ri(2) q3 xato(0) q4 to'g'ri(1) q5 to'g'ri 10.3 (tol .5)(2) q6 kutilmoqda q7 xato(0) q8 javobsiz(0)
select t.is((select score = 6 and max_score = 13 and correct_count = 4 and wrong_count = 2 and unanswered_count = 1 and pending_review_count = 1 and pending_points = 3 and accuracy_percent = 60.00
             from public.results), 'natija: ball 6/13, to''g''ri 4, xato 2, javobsiz 1, kutilmoqda 1 (3 ball), aniqlik 6/10 = 60% (kutilayotgan ball hisobga kirmaydi)');
select t.is((select status = 'submitted' and submitted_at is not null from public.attempts), 'urinish yopilgan');
select t.is((select count(*) from public.answers) = 8, 'javobsiz savol uchun ham qator yaratilgan');
select t.is((select grading = 'pending_review' and is_correct is null and points_awarded is null from public.answers where question_id = 'e1000000-0000-0000-0000-000000000006'), 'long answer: baholanishi kutilmoqda');
select t.is((select points_awarded = 0 and is_correct is false from public.answers where question_id = 'e1000000-0000-0000-0000-000000000008'), 'javobsiz savol: 0 ball');
set role authenticated;
-- idempotent
select t.is((public.submit_attempt(:'aid') ->> 'score')::numeric = 6, 'submit qayta chaqirilsa o''sha natija');
reset role;
select t.is((select count(*) from public.results) = 1, 'natija bitta qator');
set role authenticated;
select t.is((public.save_answers(:'aid', '[{"question_id":"e1000000-0000-0000-0000-000000000001","response":null,"is_flagged":false}]') ->> 'closed')::boolean, 'topshirilgandan keyin saqlash: closed=true');
select t.is((public.get_attempt(:'aid') #>> '{attempt,status}') = 'submitted' and (public.get_attempt(:'aid') #>> '{result,score}')::numeric = 6, 'get_attempt: yopilgan urinish natijasi bilan qaytadi');
select t.is((select count(*) from public.answers where attempt_id = :'aid' and response is not null and question_id = 'e1000000-0000-0000-0000-000000000001') = 1, 'topshirilgandan keyin javob o''zgarmagan');

-- ===== get_attempt_review =====
select public.get_attempt_review(:'aid') as rev \gset
select t.is(jsonb_array_length(:'rev'::jsonb -> 'questions') = 8, 'review: 8 ta savol');
select t.is((:'rev'::jsonb -> 'questions' -> 0 ->> 'explanation') = 'SIRLI-TUSHUNTIRISH-1' and (:'rev'::jsonb -> 'questions' -> 0 -> 'correct_answer' ->> 'option_id') = 'e2100000-0000-0000-0000-000000000001', 'review: to''g''ri javob va tushuntirish ko''rinadi');
select t.is((:'rev'::jsonb -> 'questions' -> 2 ->> 'is_correct') = 'false' and (:'rev'::jsonb -> 'questions' -> 5 ->> 'grading') = 'pending_review', 'review: har bir savol bahosi');

-- ===== Vaqt limiti =====
-- 1) Vaqtsiz test: deadline yo'q
select (public.start_attempt('e3000000-0000-0000-0000-000000000002') ->> 'attempt_id') as nid \gset
reset role;
select t.is((select deadline_at is null from public.attempts where id = :'nid'), 'vaqtsiz test: deadline yo''q');
delete from public.attempts where id = :'nid';
set role authenticated;

-- 2) Muddat o'tgan, grace dan tashqarida: get_attempt avtomatik yopadi (expired); saqlangan javoblar baholanadi
select (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as bid \gset
select t.is((select (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'resumed')::boolean), 'yangi urinish ochiq, davom etadi');
select public.save_answers(:'bid', '[{"question_id":"e1000000-0000-0000-0000-000000000001","response":{"option_id":"e2100000-0000-0000-0000-000000000001"},"is_flagged":false}]');
reset role;
select t.is((select attempt_no = 2 from public.attempts where id = :'bid'), 'urinish raqami 2');
update public.attempts set started_at = now() - interval '20 min', deadline_at = now() - interval '10 min' where id = :'bid';
set role authenticated;
select t.is((public.save_answers(:'bid', '[{"question_id":"e1000000-0000-0000-0000-000000000004","response":{"text":"toshkent"},"is_flagged":false}]') ->> 'closed')::boolean, 'grace dan keyin saqlash rad etiladi va urinish yopiladi');
select t.is((public.get_attempt(:'bid') #>> '{attempt,status}') = 'expired', 'muddat o''tgan urinish: expired');
reset role;
select t.is((select score = 1 and time_spent_seconds = 600 from public.results where attempt_id = :'bid'), 'expired: saqlangan javob baholandi (1 ball), vaqt limit bilan cheklandi (600 s)');
select t.is((select response is null or response = 'null'::jsonb from public.answers where attempt_id = :'bid' and question_id = 'e1000000-0000-0000-0000-000000000004'), 'grace dan keyingi javob saqlanmagan');

-- 3) Grace ichida: javoblar qabul qilinadi, holat expired
set role authenticated;
select (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as cid \gset
reset role;
update public.attempts set started_at = now() - interval '11 min', deadline_at = now() - interval '10 seconds' where id = :'cid';
set role authenticated;
select t.is((public.submit_attempt(:'cid', '[{"question_id":"e1000000-0000-0000-0000-000000000004","response":{"text":"Toshkent"},"is_flagged":false}]') ->> 'status') = 'expired', 'grace ichida topshirish: status expired');
reset role;
select t.is((select score = 1 from public.results where attempt_id = :'cid'), 'grace ichida kelgan javob hisoblandi');

-- 4) Grace dan tashqarida topshirish: javoblar e'tiborga olinmaydi
set role authenticated;
select (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as did \gset
reset role;
update public.attempts set started_at = now() - interval '20 min', deadline_at = now() - interval '5 min' where id = :'did';
set role authenticated;
select t.is((public.submit_attempt(:'did', '[{"question_id":"e1000000-0000-0000-0000-000000000004","response":{"text":"Toshkent"},"is_flagged":false}]') ->> 'score')::numeric = 0, 'grace dan keyin topshirish: javob hisoblanmaydi');
select t.expect_error(format($q$select public.get_attempt_review(%L)$q$, (select id from public.attempts where status = 'in_progress' limit 1)), 'geo:attempt_not_found');  -- (in_progress urinish yo'q => topilmaydi)

-- yangi boshlash: eski muddati o'tgan urinish avtomatik yopiladi
select (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as eid \gset
reset role;
update public.attempts set started_at = now() - interval '20 min', deadline_at = now() - interval '1 min' where id = :'eid';
set role authenticated;
select (public.start_attempt('e3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as fid \gset
select t.is(:'fid' <> :'eid', 'muddati o''tgan urinish yopilib, yangisi ochildi');
select t.expect_error(format($q$select public.get_attempt_review(%L)$q$, :'fid'), 'geo:attempt_not_finished');
reset role;
select t.is((select status = 'expired' from public.attempts where id = :'eid') and (select attempt_no = 6 from public.attempts where id = :'fid'), 'eski urinish expired, yangisi 6-urinish (eid 5-edi)');

-- ===== Aralash test =====
set role authenticated;
select t.expect_error($q$select public.create_mixed_test('grade-8', 0)$q$, 'geo:bad_request');
select t.expect_error($q$select public.create_mixed_test('grade-8', 101)$q$, 'geo:bad_request');
select t.expect_error($q$select public.create_mixed_test('grade-8', 5, null, null, 10)$q$, 'geo:bad_request');
select t.expect_error($q$select public.create_mixed_test('grade-8', 5, null, null, null, 'practice')$q$, 'geo:bad_request');
select t.expect_error($q$select public.create_mixed_test('yoq-bolim', 5)$q$, 'geo:section_not_found');
select t.expect_error($q$select public.create_mixed_test('grade-8', 5, array['yoq-mavzu'])$q$, 'geo:no_questions');
select public.create_mixed_test('grade-8', 100) as mid \gset
reset role;
select t.is((select count(*) = 8 and bool_and(exists (select 1 from public.question_keys k where k.question_id = tq.question_id)) from public.test_questions tq where test_id = :'mid'), 'aralash test: faqat kalitli 8 ta savol (kalitsiz savol tushmaydi)');
select t.is((select created_by = 'aaaaaaaa-0000-0000-0000-00000000000a' and kind = 'mixed' and time_limit_seconds is null and total_points = 13 from public.tests where id = :'mid'), 'aralash test: egasi, turi, ball');
select t.is((select count(*) = 0 from public.questions q join public.test_questions tq on tq.question_id = q.id where tq.test_id = :'mid' and q.section_id <> (select section_id from public.tests where id = :'mid')), 'aralash test: faqat o''sha bo''lim savollari');
set role authenticated;
select public.create_mixed_test('grade-8', 3, array['mavzu-1'], null, null, 'timed_exam') as xid \gset
reset role;
select t.is((select time_limit_seconds = 180 and kind = 'timed_exam' and topic_id = 'e0000000-0000-0000-0000-000000000001' from public.tests where id = :'xid') and (select count(*) = 1 from public.test_questions where test_id = :'xid'), 'vaqtli imtihon: mavzu bo''yicha filtr (1 ta savol), mavzuga bog''langan, default 60 s/savol');
set role authenticated;
select t.is((public.start_attempt(:'mid') ->> 'resumed')::boolean is false, 'shaxsiy testni egasi boshlay oladi');
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b"}', false);
select t.is((select count(*) from public.tests where created_by is not null) = 0, 'B boshqaning shaxsiy testini ko''rmaydi');
select t.expect_error(format($q$select public.start_attempt(%L)$q$, :'mid'), 'geo:test_not_found');
-- sutkalik limit
reset role;
insert into public.tests (section_id, title, created_by, created_at) select s.id, 'x', 'bbbbbbbb-0000-0000-0000-00000000000b', now() from public.sections s, generate_series(1,50) where s.slug = 'grade-8';
set role authenticated;
select t.expect_error($q$select public.create_mixed_test('grade-8', 2)$q$, 'geo:too_many_tests');
reset role;

\o
\echo 'HAMMA TEST MEXANIZMI TESTLARI O''TDI'
