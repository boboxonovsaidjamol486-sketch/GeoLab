\set ON_ERROR_STOP on
\o /dev/null
-- Test ma'lumotlari: savol id: f0..0<n>, variant id: f1..0<n*10+k> (k=1 to'g'ri, k=2 noto'g'ri)
create function t.qid(n int) returns uuid language sql as $$ select format('f0000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid $$;
create function t.oid(n int, k int) returns uuid language sql as $$ select format('f1000000-0000-0000-0000-%s', lpad((n * 10 + k)::text, 12, '0'))::uuid $$;
-- kind: c=to'g'ri, w=noto'g'ri, b=bo'sh, l=batafsil matn
create function t.item(n int, kind text) returns jsonb language sql as $$
  select jsonb_build_object('question_id', t.qid(n), 'is_flagged', false, 'response',
    case kind when 'c' then jsonb_build_object('option_id', t.oid(n, 1)) when 'w' then jsonb_build_object('option_id', t.oid(n, 2))
              when 'l' then '{"text":"Batafsil javob"}'::jsonb else 'null'::jsonb end) $$;

grant execute on all functions in schema t to anon, authenticated;   -- yangi funksiyalar standart bo'yicha yopiq

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@mail.uz'), ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@mail.uz'), ('cccccccc-0000-0000-0000-00000000000c', 'c@mail.uz');
insert into public.topics (id, section_id, slug, title) select 'f2000000-0000-0000-0000-000000000001', id, 't1', 'Mavzu Bir' from public.sections where slug = 'grade-8';
insert into public.topics (id, section_id, slug, title) select 'f2000000-0000-0000-0000-000000000002', id, 't2', 'Mavzu Ikki' from public.sections where slug = 'grade-8';
insert into public.topics (id, section_id, slug, title) select 'f2000000-0000-0000-0000-000000000003', id, 't3', 'Mavzu Uch' from public.sections where slug = 'grade-9';

insert into public.questions (id, section_id, topic_id, type, body, difficulty, points, content_hash)
select t.qid(v.n), s.id, v.topic::uuid, v.type::public.question_type, 'Savol ' || v.n, v.diff::public.difficulty_level, v.pts, 'h' || v.n
from (values (1,'grade-8','f2000000-0000-0000-0000-000000000001','single_choice','easy',1),
             (2,'grade-8','f2000000-0000-0000-0000-000000000001','single_choice','medium',1),
             (3,'grade-8','f2000000-0000-0000-0000-000000000002','single_choice','medium',1),
             (4,'grade-8','f2000000-0000-0000-0000-000000000002','single_choice','hard',1),
             (5,'grade-8','f2000000-0000-0000-0000-000000000002','long_answer','hard',2),
             (6,'grade-9','f2000000-0000-0000-0000-000000000003','single_choice','medium',1)) v(n, sec, topic, type, diff, pts)
join public.sections s on s.slug = v.sec;
insert into public.question_options (id, question_id, position, body)
select t.oid(n, k), t.qid(n), k, 'V' || k from unnest(array[1,2,3,4,6]) n, generate_series(1, 2) k;
insert into public.question_keys (question_id, answer, explanation)
select t.qid(n), jsonb_build_object('option_id', t.oid(n, 1)), 'EXPL-' || n from unnest(array[1,2,3,4,6]) n;
insert into public.question_keys (question_id, answer, explanation) values (t.qid(5), '{}', 'EXPL-5');

insert into public.tests (id, section_id, title) select 'f3000000-0000-0000-0000-000000000001', id, 'X test' from public.sections where slug = 'grade-8';
insert into public.test_questions (test_id, question_id, section_id, position) select 'f3000000-0000-0000-0000-000000000001', t.qid(n), s.id, n from generate_series(1,5) n, public.sections s where s.slug = 'grade-8';
insert into public.tests (id, section_id, title) select 'f3000000-0000-0000-0000-000000000002', id, 'Z test' from public.sections where slug = 'grade-9';
insert into public.test_questions (test_id, question_id, section_id, position) select 'f3000000-0000-0000-0000-000000000002', t.qid(6), id, 1 from public.sections where slug = 'grade-9';
insert into public.tests (id, section_id, title) select 'f3000000-0000-0000-0000-000000000003', id, 'W test' from public.sections where slug = 'grade-8';
insert into public.test_questions (test_id, question_id, section_id, position) select 'f3000000-0000-0000-0000-000000000003', t.qid(5), id, 1 from public.sections where slug = 'grade-8';

-- ===== A: 3 ta urinish (X) + 1 ta (Z) =====
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a"}', false);
select public.analytics_overview() as ov0 \gset
select t.is((:'ov0'::jsonb #>> '{totals,attempts}')::int = 0 and (:'ov0'::jsonb #>> '{totals,accuracy_percent}') is null and (:'ov0'::jsonb #>> '{totals,available_tests}')::int = 3, 'natija yo''q: attempts 0, aniqlik null (0% emas), 3 ta test mavjud');
select t.is(jsonb_array_length(:'ov0'::jsonb -> 'recent') = 0 and jsonb_array_length(:'ov0'::jsonb -> 'trend') = 0 and jsonb_array_length(:'ov0'::jsonb -> 'weak_topics') = 0, 'natija yo''q: bo''sh ro''yxatlar');

-- a1: q1 c, q2 w, q3 w, q4 c, q5 l(kutilmoqda)
select (public.start_attempt('f3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as a1 \gset
select public.submit_attempt(:'a1', jsonb_build_array(t.item(1,'c'), t.item(2,'w'), t.item(3,'w'), t.item(4,'c'), t.item(5,'l')));
-- a2: q1 c, q2 c, q3 w, q4 b, q5 b
select (public.start_attempt('f3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as a2 \gset
select public.submit_attempt(:'a2', jsonb_build_array(t.item(1,'c'), t.item(2,'c'), t.item(3,'w'), t.item(4,'b'), t.item(5,'b')));
-- a3: q1 w, q2 c, q3 c, q4 c, q5 b
select (public.start_attempt('f3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as a3 \gset
select public.submit_attempt(:'a3', jsonb_build_array(t.item(1,'w'), t.item(2,'c'), t.item(3,'c'), t.item(4,'c'), t.item(5,'b')));
-- z1: grade-9, q6 c
select (public.start_attempt('f3000000-0000-0000-0000-000000000002') ->> 'attempt_id') as z1 \gset
select public.submit_attempt(:'z1', jsonb_build_array(t.item(6,'c')));
reset role;
-- vaqtlar (Asia/Tashkent): a1 = D-3 12:00, a2 = D-2 12:00, a3 = D-1 01:00 (UTC bo'yicha D-2 20:00)
select (now() at time zone 'Asia/Tashkent')::date as d \gset
update public.results set created_at = (((:'d'::date - 3)::timestamp + interval '12 hours') at time zone 'Asia/Tashkent'), time_spent_seconds = 120 where attempt_id = :'a1';
update public.results set created_at = (((:'d'::date - 2)::timestamp + interval '12 hours') at time zone 'Asia/Tashkent'), time_spent_seconds = 60 where attempt_id = :'a2';
update public.results set created_at = (((:'d'::date - 1)::timestamp + interval '1 hour') at time zone 'Asia/Tashkent'), time_spent_seconds = 90 where attempt_id = :'a3';
update public.results set time_spent_seconds = 30 where attempt_id = :'z1';
select t.is((select pending_points = 2 and accuracy_percent = 50.00 from public.results where attempt_id = :'a1'), 'a1: kutilayotgan 2 ball aniqlikka kirmaydi (2/4 = 50%)');
select t.is((select accuracy_percent = 33.33 from public.results where attempt_id = :'a2') and (select accuracy_percent = 50.00 from public.results where attempt_id = :'a3'), 'a2 33.33%, a3 50%');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a"}', false);
-- ===== analytics_overview =====
select public.analytics_overview() as ov \gset
select t.is((:'ov'::jsonb #>> '{totals,attempts}')::int = 4, 'overview: 4 ta urinish');
select t.is((:'ov'::jsonb #>> '{totals,accuracy_percent}')::numeric = 47.06, 'overview: umumiy aniqlik (7+1)/(16+1) = 47.06');
select t.is((:'ov'::jsonb #>> '{totals,avg_score_percent}')::numeric = 58.33, 'overview: o''rtacha natija (50+33.33+50+100)/4 = 58.33');
select t.is((:'ov'::jsonb #>> '{totals,total_seconds}')::int = 300, 'overview: jami vaqt 300 s');
select t.is((:'ov'::jsonb #>> '{totals,available_tests}')::int = 3, 'overview: mavjud testlar');
select t.is((:'ov'::jsonb #>> '{by_section,grade-8,attempts}')::int = 3 and (:'ov'::jsonb #>> '{by_section,grade-8,accuracy_percent}')::numeric = 43.75 and (:'ov'::jsonb #>> '{by_section,grade-8,avg_score_percent}')::numeric = 44.44, 'bo''lim grade-8: 3 urinish, 43.75%, 44.44%');
select t.is((:'ov'::jsonb #>> '{by_section,grade-8,topics_total}')::int = 2 and (:'ov'::jsonb #>> '{by_section,grade-8,topics_practiced}')::int = 2 and (:'ov'::jsonb #>> '{by_section,grade-8,total_tests}')::int = 2, 'bo''lim grade-8: mavzular qamrovi 2/2, 2 ta test');
select t.is((:'ov'::jsonb #>> '{by_section,grade-9,attempts}')::int = 1 and (:'ov'::jsonb #>> '{by_section,grade-9,accuracy_percent}')::numeric = 100, 'bo''limlar mustaqil: grade-9 alohida (100%)');
select t.is((:'ov'::jsonb #>> '{by_section,national,attempts}')::int = 0 and (:'ov'::jsonb #>> '{by_section,national,accuracy_percent}') is null and (:'ov'::jsonb #>> '{by_section,grade-10,topics_total}')::int = 0, 'natijasiz bo''limlar: 0 urinish, aniqlik null');
select t.is((:'ov'::jsonb -> 'recent' -> 0 ->> 'title') = 'Z test' and jsonb_array_length(:'ov'::jsonb -> 'recent') = 4
            and (:'ov'::jsonb -> 'recent' -> 1 ->> 'finished_at')::timestamptz > (:'ov'::jsonb -> 'recent' -> 2 ->> 'finished_at')::timestamptz, 'overview: oxirgi testlar yangidan eskiga');
select t.is((select array_agg(x::numeric) from jsonb_array_elements_text((select jsonb_agg(e -> 'accuracy_percent') from jsonb_array_elements(:'ov'::jsonb -> 'trend') e)) x) = array[50, 33.33, 50, 100]::numeric[], 'overview: o''sish grafigi eskidan yangiga');
select t.is(jsonb_array_length(:'ov'::jsonb -> 'weak_topics') = 2 and (:'ov'::jsonb -> 'weak_topics' -> 0 ->> 'topic_title') = 'Mavzu Ikki'
            and (:'ov'::jsonb -> 'weak_topics' -> 0 ->> 'accuracy_percent')::numeric = 60 and (:'ov'::jsonb -> 'weak_topics' -> 0 ->> 'answered')::int = 5
            and (:'ov'::jsonb -> 'weak_topics' -> 1 ->> 'topic_title') = 'Mavzu Bir' and (:'ov'::jsonb -> 'weak_topics' -> 1 ->> 'accuracy_percent')::numeric = 66.67, 'zaif mavzular: eng past aniqlik birinchi; 3 tadan kam javobli mavzu kirmaydi');

-- ===== analytics_section (grade-8) =====
select public.analytics_section('grade-8') as sec \gset
select t.is((:'sec'::jsonb #>> '{summary,attempts}')::int = 3 and (:'sec'::jsonb #>> '{summary,total_seconds}')::int = 270 and (:'sec'::jsonb #>> '{summary,avg_seconds_per_question}')::numeric = 18.0, 'bo''lim: 3 urinish, 270 s, savol boshiga 18 s');
select t.is((:'sec'::jsonb #>> '{summary,accuracy_percent}')::numeric = 43.75 and (:'sec'::jsonb #>> '{summary,avg_score_percent}')::numeric = 44.44, 'bo''lim: aniqlik va o''rtacha natija');
select t.is(jsonb_array_length(:'sec'::jsonb -> 'topics') = 2
            and (:'sec'::jsonb #>> '{topics,0,title}') = 'Mavzu Ikki' and (:'sec'::jsonb #>> '{topics,0,answered}')::int = 5 and (:'sec'::jsonb #>> '{topics,0,correct}')::int = 3 and (:'sec'::jsonb #>> '{topics,0,wrong}')::int = 2 and (:'sec'::jsonb #>> '{topics,0,accuracy_percent}')::numeric = 60
            and (:'sec'::jsonb #>> '{topics,1,title}') = 'Mavzu Bir' and (:'sec'::jsonb #>> '{topics,1,answered}')::int = 6 and (:'sec'::jsonb #>> '{topics,1,accuracy_percent}')::numeric = 66.67, 'mavzular: xato ko''pi birinchi; javobsiz va kutilayotgan savollar hisobga kirmaydi');
select t.is((:'sec'::jsonb #>> '{difficulty,0,difficulty}') = 'easy' and (:'sec'::jsonb #>> '{difficulty,0,accuracy_percent}')::numeric = 66.67
            and (:'sec'::jsonb #>> '{difficulty,1,difficulty}') = 'medium' and (:'sec'::jsonb #>> '{difficulty,1,answered}')::int = 6 and (:'sec'::jsonb #>> '{difficulty,1,accuracy_percent}')::numeric = 50
            and (:'sec'::jsonb #>> '{difficulty,2,difficulty}') = 'hard' and (:'sec'::jsonb #>> '{difficulty,2,answered}')::int = 2 and (:'sec'::jsonb #>> '{difficulty,2,accuracy_percent}')::numeric = 100, 'qiyinlik bo''yicha: oson 66.67, o''rtacha 50, qiyin 100 (kutilayotgan kirmaydi)');
select t.is((:'sec'::jsonb #>> '{trend,0,delta}') is null and (:'sec'::jsonb #>> '{trend,1,delta}')::numeric = -16.67 and (:'sec'::jsonb #>> '{trend,2,delta}')::numeric = 16.67
            and (:'sec'::jsonb #>> '{trend,0,accuracy_percent}')::numeric = 50, 'testlar orasidagi o''zgarish: eskidan yangiga, delta oldingisiga nisbatan');

-- ===== analytics_progress =====
select public.analytics_progress('grade-8') as pd \gset
select t.is(jsonb_array_length(:'pd'::jsonb) = 14 and (:'pd'::jsonb #>> '{13,period_start}') = :'d' and (:'pd'::jsonb #>> '{13,attempts}')::int = 0 and (:'pd'::jsonb #>> '{13,accuracy_percent}') is null, 'kunlik: 14 ta davr, faolsiz bugun ham qatorda (aniqlik null)');
select t.is((select (e ->> 'attempts')::int = 1 and (e ->> 'accuracy_percent')::numeric = 50 and (e ->> 'seconds')::int = 120 and (e ->> 'questions_answered')::int = 4 from jsonb_array_elements(:'pd'::jsonb) e where e ->> 'period_start' = (:'d'::date - 3)::text), 'kunlik: D-3 = a1 (1 urinish, 50%, 120 s, 4 javob)');
select t.is((select (e ->> 'attempts')::int = 1 from jsonb_array_elements(:'pd'::jsonb) e where e ->> 'period_start' = (:'d'::date - 1)::text), 'vaqt zonasi Asia/Tashkent: 01:00 dagi urinish D-1 kuniga tushadi');
select public.analytics_progress('grade-8', 'day', 14, 'UTC') as pu \gset
select t.is((select (e ->> 'attempts')::int = 2 from jsonb_array_elements(:'pu'::jsonb) e where e ->> 'period_start' = (:'d'::date - 2)::text), 'xuddi shu urinish UTC bo''yicha D-2 kuniga tushadi (vaqt zonasi hisobga olinadi)');
select public.analytics_progress('grade-8', 'week', 4) as pw \gset
select t.is(jsonb_array_length(:'pw'::jsonb) = 4 and (select sum((e ->> 'attempts')::int) from jsonb_array_elements(:'pw'::jsonb) e) = 3, 'haftalik: 4 ta hafta, jami 3 urinish');
select public.analytics_progress('grade-8', 'month', 2) as pm \gset
select t.is(jsonb_array_length(:'pm'::jsonb) = 2 and (select sum((e ->> 'attempts')::int) from jsonb_array_elements(:'pm'::jsonb) e) = 3, 'oylik: 2 ta oy, jami 3 urinish');
select t.is((select sum((e ->> 'attempts')::int) from jsonb_array_elements(public.analytics_progress('grade-9')) e) = 1, 'progress bo''limlar bo''yicha ajratilgan (grade-9: 1)');
select t.expect_error($q$select public.analytics_progress('grade-8', 'year')$q$, 'geo:bad_request');
select t.expect_error($q$select public.analytics_progress('grade-8', 'day', 0)$q$, 'geo:bad_request');
select t.expect_error($q$select public.analytics_progress('grade-8', 'day', 121)$q$, 'geo:bad_request');
select t.expect_error($q$select public.analytics_progress('grade-8', 'day', 7, 'Mars/Phobos')$q$, 'geo:bad_request');
select t.expect_error($q$select public.analytics_progress('yoq-bolim')$q$, 'geo:section_not_found');
select t.expect_error($q$select public.analytics_section('yoq-bolim')$q$, 'geo:section_not_found');

-- ===== Xatolar daftari =====
select public.list_mistakes('grade-8') as m1 \gset
select t.is((:'m1'::jsonb ->> 'total')::int = 1 and (:'m1'::jsonb #>> '{items,0,id}') = t.qid(1)::text and (:'m1'::jsonb #>> '{items,0,times_wrong}')::int = 1
            and (:'m1'::jsonb #>> '{items,0,times_correct}')::int = 2 and (:'m1'::jsonb #>> '{items,0,resolved}') = 'false', 'xatolar: faqat hal qilinmagan (oxirgi javobi noto''g''ri) savol: q1');
select t.is((:'m1'::jsonb #>> '{items,0,topic_title}') = 'Mavzu Bir' and (:'m1'::jsonb #>> '{items,0,explanation}') = 'EXPL-1'
            and (:'m1'::jsonb #>> '{items,0,correct_answer,option_id}') = t.oid(1, 1)::text and (:'m1'::jsonb #>> '{items,0,response,option_id}') = t.oid(1, 2)::text
            and jsonb_array_length(:'m1'::jsonb -> 'items' -> 0 -> 'options') = 2, 'xatolar: mavzu, to''g''ri javob, tushuntirish, sizning noto''g''ri javobingiz, variantlar');
select public.list_mistakes('grade-8', true) as m2 \gset
select t.is((:'m2'::jsonb ->> 'total')::int = 3 and (:'m2'::jsonb #>> '{items,0,id}') = t.qid(1)::text and (:'m2'::jsonb #>> '{items,1,id}') = t.qid(3)::text and (:'m2'::jsonb #>> '{items,2,id}') = t.qid(2)::text
            and (:'m2'::jsonb #>> '{items,1,resolved}') = 'true' and (:'m2'::jsonb #>> '{items,1,times_wrong}')::int = 2, 'xatolar tarixi: hal qilinmagan birinchi, so''ng hal qilinganlar yangidan eskiga; q4 (bo''sh) va q5 (kutilmoqda) kirmaydi');
select t.is((public.list_mistakes('grade-8', true, 1, 1) #>> '{items,0,id}') = t.qid(3)::text and (public.list_mistakes('grade-8', true, 1, 1) ->> 'total')::int = 3, 'sahifalash: limit 1 offset 1 = q3, total 3');
select t.expect_error($q$select public.list_mistakes('grade-8', false, 0)$q$, 'geo:bad_request');
select t.expect_error($q$select public.list_mistakes('grade-8', false, 20, -1)$q$, 'geo:bad_request');
select t.is((public.list_mistakes('grade-9') ->> 'total')::int = 0, 'xatolar: boshqa bo''limda xato yo''q');

-- ===== Davom etayotgan urinish tavsiyasi =====
select (public.start_attempt('f3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as a4 \gset
select t.is(jsonb_array_length(public.analytics_overview() -> 'active_attempts') = 1 and (public.analytics_overview() #>> '{active_attempts,0,test_title}') = 'X test', 'davom etayotgan urinish ro''yxatda');
select t.is((public.analytics_overview() #>> '{totals,attempts}')::int = 4, 'davom etayotgan urinish natijalar soniga kirmaydi');
reset role;
update public.attempts set deadline_at = now() - interval '1 minute' where id = :'a4';
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a"}', false);
select t.is(jsonb_array_length(public.analytics_overview() -> 'active_attempts') = 0, 'muddati o''tgan urinish "davom ettirish" deb taklif qilinmaydi');

-- ===== B: o'z ma'lumoti, A ning ma'lumoti ko'rinmaydi =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b"}', false);
select (public.start_attempt('f3000000-0000-0000-0000-000000000001') ->> 'attempt_id') as b1 \gset
select public.submit_attempt(:'b1', jsonb_build_array(t.item(1,'w'), t.item(2,'w'), t.item(3,'w'), t.item(4,'w'), t.item(5,'l')));
select t.is((public.analytics_overview() #>> '{totals,attempts}')::int = 1 and (public.analytics_overview() #>> '{totals,accuracy_percent}')::numeric = 0, 'B: faqat o''z urinishi, aniqlik 0%');
select t.is(jsonb_array_length(public.analytics_overview() -> 'recent') = 1 and jsonb_array_length(public.analytics_overview() -> 'weak_topics') = 0, 'B: A ning natijalari ko''rinmaydi; 3 tadan kam javobli mavzu zaif emas');
select t.is((public.analytics_section('grade-8') #>> '{summary,attempts}')::int = 1 and (public.list_mistakes('grade-8') ->> 'total')::int = 4, 'B: bo''lim tahlili va xatolar faqat o''zinikidan (4 ta xato)');
select t.is((select count(*) = 4 and bool_and((e ->> 'times_wrong')::int = 1 and (e ->> 'times_correct')::int = 0 and (e ->> 'resolved') = 'false')
               from jsonb_array_elements(public.list_mistakes('grade-8') -> 'items') e), 'B: xatolar HISOBI faqat o''zinikidan (har biri 1 marta xato, 0 marta to''g''ri; A ning javoblari aralashmaydi)');
select t.is((select sum((e ->> 'attempts')::int) from jsonb_array_elements(public.analytics_progress('grade-8')) e) = 1, 'B: progress faqat o''zinikidan');
select t.is(jsonb_array_length(public.analytics_overview() -> 'active_attempts') = 0, 'B: A ning davom etayotgan urinishi ko''rinmaydi');

-- ===== C: faqat kutilayotgan javob => aniqlik NULL =====
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000c"}', false);
select (public.start_attempt('f3000000-0000-0000-0000-000000000003') ->> 'attempt_id') as c1 \gset
select public.submit_attempt(:'c1', jsonb_build_array(t.item(5,'l')));
select public.analytics_overview() as ovc \gset
select t.is((:'ovc'::jsonb #>> '{totals,attempts}')::int = 1 and (:'ovc'::jsonb #>> '{totals,accuracy_percent}') is null and (:'ovc'::jsonb #>> '{totals,avg_score_percent}') is null
            and jsonb_array_length(:'ovc'::jsonb -> 'trend') = 0 and (:'ovc'::jsonb #>> '{recent,0,accuracy_percent}') is null, 'faqat kutilayotgan javob: aniqlik NULL ("0%" emas), grafikka kirmaydi');

-- ===== Ruxsatlar =====
reset role; set role anon;
select t.expect_error($q$select public.analytics_overview()$q$, 'permission denied');
select t.expect_error($q$select public.list_mistakes('grade-8')$q$, 'permission denied');
reset role; set role authenticated;
select set_config('request.jwt.claims', '', false);
select t.expect_error($q$select public.analytics_overview()$q$, 'geo:not_authenticated');
select t.expect_error($q$select public.analytics_section('grade-8')$q$, 'geo:not_authenticated');
select t.expect_error($q$select public.analytics_progress('grade-8')$q$, 'geo:not_authenticated');
select t.expect_error($q$select public.list_mistakes('grade-8')$q$, 'geo:not_authenticated');
select t.expect_error($q$select public._section_id('grade-8')$q$, 'permission denied');
reset role;
\o
\echo 'HAMMA TAHLIL TESTLARI O''TDI'
