\set ON_ERROR_STOP on
\o /dev/null
-- Phase 8: import_questions() xavfsizligi va to'g'riligi.
-- ===== Tayyorlash =====
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@mail.uz'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'oddiy@mail.uz');
insert into public.question_importers (user_id) values ('aaaaaaaa-0000-0000-0000-000000000001');
insert into public.topics (section_id, slug, title) select id, 'litosfera', 'Litosfera' from public.sections where slug = 'grade-8';

create function t.h(n int) returns text language sql immutable as $$ select lpad(to_hex(n), 64, '0') $$;
create function t.sc(p_slug text) returns uuid language sql as $$ select id from public.sections s where s.slug = p_slug $$;

-- schema.js validateQuestion() chiqishi shaklida 8 tur uchun yuklama
create function t.payload() returns jsonb language sql as $$ select jsonb_build_array(
  jsonb_build_object('index',0,'content_hash',t.h(1),'question', '{"type":"single_choice","body":"S1","topic":"litosfera","difficulty":"easy","points":2,"explanation":"IZOH1","source":"kitob",
     "media":null,"options":[{"side":null,"position":0,"body":"A"},{"side":null,"position":1,"body":"B"},{"side":null,"position":2,"body":"C"}],"answer":{"optionIndex":1}}'::jsonb),
  jsonb_build_object('index',1,'content_hash',t.h(2),'question', '{"type":"multiple_choice","body":"S2","topic":null,"difficulty":"medium","points":1,"explanation":null,"source":null,"media":null,
     "options":[{"side":null,"position":0,"body":"A"},{"side":null,"position":1,"body":"B"},{"side":null,"position":2,"body":"C"}],"answer":{"optionIndexes":[0,2]}}'::jsonb),
  jsonb_build_object('index',2,'content_hash',t.h(3),'question', '{"type":"true_false","body":"S3","options":[{"side":null,"position":0,"body":"Togri"},{"side":null,"position":1,"body":"Notogri"}],"answer":{"optionIndex":1}}'::jsonb),
  jsonb_build_object('index',3,'content_hash',t.h(4),'question', '{"type":"short_answer","body":"S4","options":[],"answer":{"accepted":["Toshkent","Tashkent"],"caseSensitive":false}}'::jsonb),
  jsonb_build_object('index',4,'content_hash',t.h(5),'question', '{"type":"numerical","body":"S5","options":[],"answer":{"value":12.5,"tolerance":0.1}}'::jsonb),
  jsonb_build_object('index',5,'content_hash',t.h(6),'question', '{"type":"long_answer","body":"S6","options":[],"answer":{"rubric":null}}'::jsonb),
  jsonb_build_object('index',6,'content_hash',t.h(7),'question', '{"type":"image","body":"S7","media":{"url":"https://x/y.png","alt":"xarita"},
     "options":[{"side":null,"position":0,"body":"A"},{"side":null,"position":1,"body":"B"}],"answer":{"optionIndex":0}}'::jsonb),
  jsonb_build_object('index',7,'content_hash',t.h(8),'question', '{"type":"matching","body":"S8",
     "options":[{"side":"left","position":0,"body":"L0"},{"side":"left","position":1,"body":"L1"},{"side":"right","position":0,"body":"R0"},{"side":"right","position":1,"body":"R1"},{"side":"right","position":2,"body":"R2"}],
     "answer":{"pairs":[[0,2],[1,0]]}}'::jsonb)
) $$;
-- bitta savollik yuklama (hash raqami va qo'shimcha o'zgartirish bilan)
create function t.one(n int, patch jsonb default '{}') returns jsonb language sql as $$ select jsonb_build_array(jsonb_build_object('index',0,'content_hash',t.h(n),
  'question', ('{"type":"single_choice","body":"Savol","options":[{"side":null,"position":0,"body":"A"},{"side":null,"position":1,"body":"B"}],"answer":{"optionIndex":0}}'::jsonb || patch))) $$;
grant execute on all functions in schema t to anon, authenticated, service_role;
grant usage on schema t to service_role;

-- ===== 1) Kim chaqira oladi =====
begin; set local role anon;
select t.expect_error($q$select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.payload())$q$, 'permission denied');
rollback;
begin; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- importer bo'lsa ham brauzer (authenticated roli) funksiyani chaqira olmaydi: faqat Edge Function (service_role)
select t.expect_error($q$select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.payload())$q$, 'permission denied');
select t.expect_error($q$select * from public.question_importers$q$, 'permission denied');
select t.expect_error($q$select * from public.question_imports$q$, 'permission denied');
select t.expect_error($q$insert into public.question_importers (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002')$q$, 'permission denied');
select t.expect_error($q$insert into public.questions (section_id, type, body, content_hash) select id, 'single_choice', 'x', 'hh' from public.sections limit 1$q$, 'permission denied');
rollback;

-- service_role chaqirsa ham, importer bo'lmagan foydalanuvchi nomidan rad etiladi (ikkinchi qavat)
begin; set local role service_role;
select t.expect_error($q$select public.import_questions('bbbbbbbb-0000-0000-0000-000000000002', 'grade-8', t.payload())$q$, 'geo:not_importer');
select t.expect_error($q$select public.import_questions(null, 'grade-8', t.payload())$q$, 'geo:not_importer');
select t.expect_error($q$select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-99', t.payload())$q$, 'geo:bad_section');
select t.expect_error($q$select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', '[]')$q$, 'geo:bad_payload');
select t.expect_error($q$select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', '{"a":1}')$q$, 'geo:bad_payload');
select t.expect_error($q$select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.payload(), '{"source_format":"exe"}')$q$, 'geo:bad_payload');
select t.expect_error($q$select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8',
   (select jsonb_agg(x) from generate_series(1, 501) g, lateral (select t.one(g) -> 0 as x) s))$q$, 'geo:bad_payload');
rollback;
select t.is((select count(*) from public.questions) = 0, 'rad etilgan chaqiruvlar bazaga hech narsa yozmadi');
select t.is((select count(*) from public.question_imports) = 0, 'rad etilgan chaqiruvlar jurnalga yozilmadi');

-- ===== 2) Muvaffaqiyatli import: 8 tur =====
create temp table r1 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.payload(), '{"filename":"a.json","source_format":"json"}') as j;
select t.is((select j ->> 'status' = 'completed' and (j ->> 'inserted')::int = 8 and (j ->> 'failed')::int = 0 and (j ->> 'duplicates')::int = 0 from r1), '8 tur: hammasi yozildi');
select t.is((select count(*) from public.questions where section_id = t.sc('grade-8')) = 8, '8 savol grade-8 ga yozildi');
select t.is((select count(*) from public.question_keys) = 8, 'har bir savolga kalit yozildi');
select t.is((select count(*) from public.questions where section_id <> t.sc('grade-8')) = 0, 'boshqa bo''limlarga hech narsa tushmadi');
select t.is((select topic_id is not null and difficulty = 'easy' and points = 2 and source = 'kitob' from public.questions where body = 'S1'), 'S1: mavzu, qiyinlik, ball, manba saqlandi');
select t.is((select explanation = 'IZOH1' from public.question_keys k join public.questions q on q.id = k.question_id where q.body = 'S1'), 'tushuntirish question_keys ga yozildi');
select t.is((select media_url = 'https://x/y.png' and media_alt = 'xarita' from public.questions where body = 'S7'), 'rasm va alt saqlandi');

-- To'g'ri javoblar variant UUID larga to'g'ri aylantirilganini haqiqiy baholash funksiyasi bilan tekshiramiz
select t.is((select (public.grade_answer('single_choice', k.answer, jsonb_build_object('option_id', o.id))).is_correct
             from public.questions q join public.question_keys k on k.question_id = q.id
             join public.question_options o on o.question_id = q.id and o.position = 1 where q.body = 'S1'), 'single_choice: B (indeks 1) to''g''ri deb baholandi');
select t.is(not (select (public.grade_answer('single_choice', k.answer, jsonb_build_object('option_id', o.id))).is_correct
             from public.questions q join public.question_keys k on k.question_id = q.id
             join public.question_options o on o.question_id = q.id and o.position = 0 where q.body = 'S1'), 'single_choice: A noto''g''ri');
select t.is((select (public.grade_answer('multiple_choice', k.answer,
              jsonb_build_object('option_ids', (select jsonb_agg(o.id) from public.question_options o where o.question_id = q.id and o.position in (0, 2))))).is_correct
             from public.questions q join public.question_keys k on k.question_id = q.id where q.body = 'S2'), 'multiple_choice: [0,2] to''g''ri');
select t.is((select (public.grade_answer('true_false', k.answer, jsonb_build_object('option_id', o.id))).is_correct
             from public.questions q join public.question_keys k on k.question_id = q.id
             join public.question_options o on o.question_id = q.id and o.position = 1 where q.body = 'S3'), 'true_false: indeks 1 to''g''ri');
select t.is((select (public.grade_answer('short_answer', k.answer, '{"text":" TASHKENT "}')).is_correct from public.questions q join public.question_keys k on k.question_id = q.id where q.body = 'S4'), 'short_answer qabul qilinadi');
select t.is((select (public.grade_answer('numerical', k.answer, '{"text":"12,55"}')).is_correct from public.questions q join public.question_keys k on k.question_id = q.id where q.body = 'S5'), 'numerical: tolerance ishlaydi');
select t.is((select (public.grade_answer('long_answer', k.answer, '{"text":"abc"}')).grading = 'pending_review' from public.questions q join public.question_keys k on k.question_id = q.id where q.body = 'S6'), 'long_answer: qo''lda baholanadi');
select t.is((select (public.grade_answer('image', k.answer, jsonb_build_object('option_id', o.id))).is_correct
             from public.questions q join public.question_keys k on k.question_id = q.id
             join public.question_options o on o.question_id = q.id and o.position = 0 where q.body = 'S7'), 'image: indeks 0 to''g''ri');
select t.is((select (public.grade_answer('matching', k.answer,
              jsonb_build_object('pairs', jsonb_build_object(
                (select o.id::text from public.question_options o where o.question_id = q.id and o.side = 'left' and o.position = 0),
                (select o.id::text from public.question_options o where o.question_id = q.id and o.side = 'right' and o.position = 2),
                (select o.id::text from public.question_options o where o.question_id = q.id and o.side = 'left' and o.position = 1),
                (select o.id::text from public.question_options o where o.question_id = q.id and o.side = 'right' and o.position = 0)))
             )).is_correct from public.questions q join public.question_keys k on k.question_id = q.id where q.body = 'S8'), 'matching: juftliklar [[0,2],[1,0]] to''g''ri');

select t.is((select count(*) = 1 and bool_and(status = 'completed' and inserted = 8 and filename = 'a.json' and user_id = 'aaaaaaaa-0000-0000-0000-000000000001') from public.question_imports), 'jurnal yozildi');

-- ===== 3) Takroriylar: xuddi shu fayl qayta =====
create temp table r2 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.payload()) as j;
select t.is((select (j ->> 'duplicates')::int = 8 and (j ->> 'inserted')::int = 0 and j ->> 'status' = 'nothing_imported' from r2), 'qayta import: 8 ta takroriy, 0 yangi');
select t.is((select count(*) from public.questions) = 8, 'takroriylar bazani ko''paytirmadi');

-- ===== 4) Bo'limlar mustaqilligi =====
create temp table r3 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'national', t.one(1)) as j;
select t.is((select (j ->> 'inserted')::int = 1 from r3), 'bir xil hash boshqa bo''limda takroriy hisoblanmaydi');
select t.is((select count(*) from public.questions where section_id = t.sc('national')) = 1 and (select count(*) from public.questions where section_id = t.sc('grade-8')) = 8, 'savollar o''z bo''limida');
-- grade-8 ning mavzusi grade-9 ga import qilinganda topilmaydi (bo'limlararo aralashma yo'q)
create temp table r4 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-9', t.one(50, '{"topic":"litosfera"}')) as j;
select t.is((select (j ->> 'failed')::int = 1 and j -> 'items' -> 0 ->> 'reason' like '%unknown_topic%' from r4), 'boshqa bo''lim mavzusi rad etildi');
select t.is((select count(*) from public.questions where section_id = t.sc('grade-9')) = 0, 'grade-9 bo''sh qoldi');

-- ===== 5) Qisman xato: yaxshi, yomon, yaxshi =====
create function t.mixed() returns jsonb language sql as $$
  select t.one(100) || jsonb_build_array((t.one(101, '{"topic":"yoq-mavzu"}') -> 0) || '{"index":1}') || jsonb_build_array((t.one(102) -> 0) || '{"index":2}')
$$;
grant execute on function t.mixed() to service_role;
create temp table r5 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.mixed(), '{"filename":"mixed.json"}') as j;
select t.is((select j ->> 'status' = 'completed_with_errors' and (j ->> 'inserted')::int = 2 and (j ->> 'failed')::int = 1 from r5), 'qisman xato: 2 yozildi, 1 xato');
select t.is((select count(*) from public.questions where content_hash in (t.h(100), t.h(102))) = 2, 'yaxshi savollar yozildi');
select t.is((select count(*) from public.questions where content_hash = t.h(101)) = 0, 'xato savol bazada qolmadi');
select t.is((select (j -> 'items' -> 1 ->> 'status') = 'failed' and (j -> 'items' -> 1 ->> 'index')::int = 1 from r5), 'hisobot xato indeksini to''g''ri ko''rsatadi');
-- javobsiz (yaroqsiz indeks) savol: variantlari ham, savoli ham qolmaydi
create temp table r6 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.one(110, '{"answer":{"optionIndex":9}}')) as j;
select t.is((select (j ->> 'failed')::int = 1 and j -> 'items' -> 0 ->> 'reason' like '%missing_answer%' from r6), 'yaroqsiz to''g''ri javob indeksi rad etildi');
select t.is((select count(*) from public.questions where content_hash = t.h(110)) = 0 and (select count(*) from public.question_options o where not exists (select 1 from public.questions q where q.id = o.question_id)) = 0, 'yarim yozilgan qoldiq yo''q');
create temp table r7 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.one(111, '{"answer":null}')) as j;
select t.is((select (j ->> 'failed')::int = 1 from r7), 'javobsiz savol (answer yo''q) rad etildi');
create temp table r8 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.one(112, '{"type":"singel"}')) as j;
select t.is((select (j ->> 'failed')::int = 1 from r8), 'noto''g''ri tur rad etildi');
create temp table r9 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', jsonb_build_array(jsonb_build_object('index',0,'content_hash','abc','question', t.one(1) -> 0 -> 'question'))) as j;
select t.is((select (j ->> 'failed')::int = 1 and j -> 'items' -> 0 ->> 'reason' like '%bad_hash%' from r9), 'noto''g''ri hash rad etildi');

-- ===== 6) Atomic rejim: bittasi xato => hech narsa yozilmaydi =====
-- atomic sinovi uchun yangi hashlar (100/102 allaqachon bazada)
create function t.mixed2() returns jsonb language sql as $$
  select t.one(200) || jsonb_build_array((t.one(201, '{"topic":"yoq-mavzu"}') -> 0) || '{"index":1}') || jsonb_build_array((t.one(202) -> 0) || '{"index":2}')
$$;
grant execute on function t.mixed2() to service_role;
create temp table r11 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.mixed2(), '{"atomic":true,"filename":"atomic.json"}') as j;
select t.is((select j ->> 'status' = 'rolled_back' and (j ->> 'inserted')::int = 0 and (j ->> 'failed')::int = 1 from r11), 'atomic: holat rolled_back');
select t.is((select count(*) from public.questions where content_hash in (t.h(200), t.h(201), t.h(202))) = 0, 'atomic: hech bir savol yozilmadi');
select t.is((select count(*) from public.question_options o where not exists (select 1 from public.questions q where q.id = o.question_id)) = 0
        and (select count(*) from public.question_keys k where not exists (select 1 from public.questions q where q.id = k.question_id)) = 0, 'atomic: qoldiq variant/kalit yo''q');
select t.is((select j -> 'items' -> 0 ->> 'status' = 'rolled_back' and j -> 'items' -> 1 ->> 'status' = 'failed' from r11), 'atomic: hisobotda holatlar to''g''ri');
select t.is((select count(*) = 1 from public.question_imports where status = 'rolled_back' and filename = 'atomic.json' and inserted = 0), 'atomic: jurnalga yozildi');
-- atomic + hammasi yaxshi => yoziladi
create temp table r12 as select public.import_questions('aaaaaaaa-0000-0000-0000-000000000001', 'grade-8', t.one(300), '{"atomic":true}') as j;
select t.is((select j ->> 'status' = 'completed' from r12), 'atomic: xatosiz bo''lsa yoziladi');

-- ===== 7) Maxfiylik: oddiy foydalanuvchi kalitlarni va jurnalni ko'ra olmaydi, savol esa ko'rinadi =====
begin; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
select t.expect_error('select * from public.question_keys', 'permission denied');
select t.expect_error('select * from public.question_imports', 'permission denied');
select t.is((select count(*) from public.questions where body = 'S1') = 1, 'import qilingan savol oddiy foydalanuvchiga ko''rinadi');
select t.expect_error($q$update public.questions set body = 'buzildi'$q$, 'permission denied');
rollback;

-- ===== 8) Funksiya ruxsatlari =====
select t.is(not has_function_privilege('anon', 'public.import_questions(uuid,text,jsonb,jsonb)', 'execute'), 'anon import_questions ni chaqira olmaydi');
select t.is(not has_function_privilege('authenticated', 'public.import_questions(uuid,text,jsonb,jsonb)', 'execute'), 'authenticated import_questions ni chaqira olmaydi');
select t.is(has_function_privilege('service_role', 'public.import_questions(uuid,text,jsonb,jsonb)', 'execute'), 'service_role import_questions ni chaqira oladi');

\o
\echo 'HAMMA IMPORT TESTLARI O''TDI'
