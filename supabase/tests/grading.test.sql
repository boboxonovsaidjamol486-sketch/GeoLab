\set ON_ERROR_STOP on
\o /dev/null
create function t.g(qtype public.question_type, key jsonb, resp jsonb) returns text language sql as $$
  select coalesce(is_correct::text, 'null') || '/' || grading from public.grade_answer(qtype, key, resp) $$;

-- single / image / true_false
select t.is(t.g('single_choice', '{"option_id":"a"}', '{"option_id":"a"}') = 'true/auto_graded', 'single: to''g''ri');
select t.is(t.g('single_choice', '{"option_id":"a"}', '{"option_id":"b"}') = 'false/auto_graded', 'single: noto''g''ri');
select t.is(t.g('single_choice', '{"option_id":"a"}', null) = 'false/auto_graded', 'single: javobsiz');
select t.is(t.g('single_choice', '{"option_id":"a"}', '{"option_id":null}') = 'false/auto_graded', 'single: option_id null');
select t.is(t.g('single_choice', '{"option_id":"a"}', '"abc"') = 'false/auto_graded', 'single: shakli noto''g''ri javob xato bermaydi');
select t.is(t.g('true_false', '{"option_id":"t"}', '{"option_id":"t"}') = 'true/auto_graded', 'true_false');
select t.is(t.g('image', '{"option_id":"a"}', '{"option_id":"a"}') = 'true/auto_graded', 'image');
-- multiple
select t.is(t.g('multiple_choice', '{"option_ids":["a","b"]}', '{"option_ids":["b","a"]}') = 'true/auto_graded', 'multiple: tartib ahamiyatsiz');
select t.is(t.g('multiple_choice', '{"option_ids":["a","b"]}', '{"option_ids":["a","a","b"]}') = 'true/auto_graded', 'multiple: takror ahamiyatsiz');
select t.is(t.g('multiple_choice', '{"option_ids":["a","b"]}', '{"option_ids":["a"]}') = 'false/auto_graded', 'multiple: yetishmaydi');
select t.is(t.g('multiple_choice', '{"option_ids":["a","b"]}', '{"option_ids":["a","b","c"]}') = 'false/auto_graded', 'multiple: ortiqcha');
select t.is(t.g('multiple_choice', '{"option_ids":["a","b"]}', '{"option_ids":[]}') = 'false/auto_graded', 'multiple: bo''sh');
select t.is(t.g('multiple_choice', '{"option_ids":["a","b"]}', '{"option_ids":"a"}') = 'false/auto_graded', 'multiple: massiv emas => xato bermaydi');
-- short answer
select t.is(t.g('short_answer', '{"accepted":["Toshkent","Tashkent"]}', '{"text":"  TASHKENT "}') = 'true/auto_graded', 'short: registr va bo''shliq');
select t.is(t.g('short_answer', '{"accepted":["O''zbekiston"]}', '{"text":"Oʻzbekiston"}') = 'true/auto_graded', 'short: apostrof oʻ');
select t.is(t.g('short_answer', '{"accepted":["O''zbekiston"]}', '{"text":"O‘zbekiston"}') = 'true/auto_graded', 'short: apostrof ‘');
select t.is(t.g('short_answer', '{"accepted":["Sirdaryo"]}', '{"text":"Sir   daryo"}') = 'false/auto_graded', 'short: ichki bo''shliq farqi (bitta bo''shliqqa keltiriladi, harf farqi emas)'); -- "sir daryo" != "sirdaryo"
select t.is(t.g('short_answer', '{"accepted":["Amu Darya"]}', '{"text":"amu    darya"}') = 'true/auto_graded', 'short: ketma-ket bo''shliqlar');
select t.is(t.g('short_answer', '{"accepted":["Abc"],"case_sensitive":true}', '{"text":"abc"}') = 'false/auto_graded', 'short: registr muhim');
select t.is(t.g('short_answer', '{"accepted":["Abc"],"case_sensitive":true}', '{"text":"Abc"}') = 'true/auto_graded', 'short: registr muhim, to''g''ri');
select t.is(t.g('short_answer', '{"accepted":["a"]}', '{"text":"   "}') = 'false/auto_graded', 'short: bo''sh matn');
-- numerical
select t.is(t.g('numerical', '{"value":12.5}', '{"text":"12.5"}') = 'true/auto_graded', 'numerical: nuqta');
select t.is(t.g('numerical', '{"value":12.5}', '{"text":"12,5"}') = 'true/auto_graded', 'numerical: vergul');
select t.is(t.g('numerical', '{"value":12.5}', '{"text":"12.6"}') = 'false/auto_graded', 'numerical: noto''g''ri');
select t.is(t.g('numerical', '{"value":100,"tolerance":2}', '{"text":"101.5"}') = 'true/auto_graded', 'numerical: tolerance ichida');
select t.is(t.g('numerical', '{"value":100,"tolerance":2}', '{"text":"102.5"}') = 'false/auto_graded', 'numerical: tolerance tashqarisida');
select t.is(t.g('numerical', '{"value":-3}', '{"text":"-3"}') = 'true/auto_graded', 'numerical: manfiy');
select t.is(t.g('numerical', '{"value":5}', '{"text":"abc"}') = 'false/auto_graded', 'numerical: matn xato bermaydi');
select t.is(t.g('numerical', '{"value":5}', '{"text":"NaN"}') = 'false/auto_graded', 'numerical: NaN');
select t.is(t.g('numerical', '{"value":5}', '{"value":5}') = 'true/auto_graded', 'numerical: {"value":..} shakli');
-- matching
select t.is(t.g('matching', '{"pairs":{"l1":"r2","l2":"r1"}}', '{"pairs":{"l2":"r1","l1":"r2"}}') = 'true/auto_graded', 'matching: tartib ahamiyatsiz');
select t.is(t.g('matching', '{"pairs":{"l1":"r2","l2":"r1"}}', '{"pairs":{"l1":"r1","l2":"r2"}}') = 'false/auto_graded', 'matching: xato juftlik');
select t.is(t.g('matching', '{"pairs":{"l1":"r2","l2":"r1"}}', '{"pairs":{"l1":"r2"}}') = 'false/auto_graded', 'matching: to''liq emas');
-- long answer
select t.is(t.g('long_answer', '{}', '{"text":"Batafsil javob"}') = 'null/pending_review', 'long: tekshiruv kutilmoqda');
select t.is(t.g('long_answer', '{}', '{"text":""}') = 'false/auto_graded', 'long: bo''sh javob tekshiruv talab qilmaydi');
-- normalize
select t.is(public.normalize_answer_text('  Oʻzbek‘iston  ') = 'o''zbek''iston', 'normalize');
select t.is(public.is_blank_response('{"text":" "}') and public.is_blank_response(null) and not public.is_blank_response('{"text":"x"}'), 'is_blank_response');

-- Ruxsatlar: oddiy foydalanuvchi bu funksiyalarni chaqira olmaydi
begin; set local role authenticated;
select t.expect_error($q$select * from public.grade_answer('single_choice', '{"option_id":"a"}', '{"option_id":"a"}')$q$, 'permission denied');
rollback;
\o
\echo 'HAMMA BAHOLASH TESTLARI O''TDI'
