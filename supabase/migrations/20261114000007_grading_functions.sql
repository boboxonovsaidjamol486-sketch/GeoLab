-- Phase 5 / 7: javobni tekshirish (server tomonida). Bu funksiyalar "sof" (jadvalga tegmaydi):
--   grade_answer(tur, maxfiy_kalit, foydalanuvchi_javobi) -> (is_correct, grading)
-- Ularni mijoz (brauzer) chaqira olmaydi: Phase 6 dagi security definer funksiya (submit_attempt) chaqiradi.
--
-- Foydalanuvchi javobi (response) shakllari:
--   single_choice | image | true_false : {"option_id": "<uuid>"}
--   multiple_choice                    : {"option_ids": ["<uuid>", ...]}
--   short_answer | numerical | long_answer : {"text": "..."}
--   matching                           : {"pairs": {"<left uuid>": "<right uuid>"}}
-- Baholash qoidasi: to'liq to'g'ri bo'lsa to'liq ball, aks holda 0 (qisman ball yo'q).

create function public.normalize_answer_text(t text, fold_case boolean default true) returns text
language sql immutable set search_path = '' as $$
  -- Apostrof variantlari (o' o‘ oʻ o’ o` o´) bitta belgiga keltiriladi: o'zbek yozuvidagi eng keng tarqalgan nomuvofiqlik.
  select btrim(regexp_replace(
           case when fold_case then lower(x.v) else x.v end, '\s+', ' ', 'g'))
  from (select translate(coalesce(t, ''),
                         chr(699) || chr(700) || chr(8216) || chr(8217) || chr(96) || chr(180),
                         repeat('''', 6)) as v) x
$$;

-- Bo'sh (javob berilmagan) javobmi?
create function public.is_blank_response(resp jsonb) returns boolean
language sql immutable set search_path = '' as $$
  -- coalesce shart: jsonb_typeof(yo'q kalit) NULL beradi, "false OR NULL" esa NULL bo'lib qoladi.
  select coalesce(
         resp is null
      or resp = 'null'::jsonb
      or resp = '{}'::jsonb
      or (jsonb_typeof(resp -> 'text') = 'string' and btrim(resp ->> 'text') = '')
      or (jsonb_typeof(resp -> 'option_ids') = 'array' and jsonb_array_length(resp -> 'option_ids') = 0)
      or (jsonb_typeof(resp -> 'pairs') = 'object' and resp -> 'pairs' = '{}'::jsonb),
      false)
$$;

create function public.grade_answer(qtype public.question_type, key jsonb, resp jsonb)
returns table (is_correct boolean, grading public.grading_status)
language plpgsql immutable set search_path = '' as $$
declare
  ok  boolean := false;
  cs  boolean;
  txt text;
  num numeric;
  tol numeric;
begin
  if public.is_blank_response(resp) then
    return query select false, 'auto_graded'::public.grading_status; return;
  end if;
  -- Batafsil javob avtomatik baholanmaydi: "tekshiruv kutilmoqda" deb belgilanadi.
  if qtype = 'long_answer' then
    return query select null::boolean, 'pending_review'::public.grading_status; return;
  end if;

  if qtype in ('single_choice', 'image', 'true_false') then
    ok := (resp ->> 'option_id') is not distinct from (key ->> 'option_id');

  elsif qtype = 'multiple_choice' then
    -- Tartib va takrorlanish ahamiyatsiz; ortiqcha yoki yetishmayotgan variant => noto'g'ri
    if jsonb_typeof(resp -> 'option_ids') = 'array' then
      ok := (select coalesce(array_agg(distinct x order by x), '{}') from jsonb_array_elements_text(resp -> 'option_ids') as x)
          = (select coalesce(array_agg(distinct x order by x), '{}') from jsonb_array_elements_text(key -> 'option_ids') as x);
    end if;

  elsif qtype = 'short_answer' then
    cs := coalesce((key ->> 'case_sensitive')::boolean, false);
    txt := public.normalize_answer_text(resp ->> 'text', not cs);
    ok := exists (select 1 from jsonb_array_elements_text(key -> 'accepted') as a
                  where public.normalize_answer_text(a, not cs) = txt);

  elsif qtype = 'numerical' then
    begin
      -- "12,5" va "12.5" ikkalasi qabul qilinadi
      num := replace(btrim(coalesce(resp ->> 'text', resp ->> 'value')), ',', '.')::numeric;
      tol := coalesce((key ->> 'tolerance')::numeric, 0);
      ok := num <> 'NaN'::numeric and abs(num - (key ->> 'value')::numeric) <= tol;
    exception when others then
      ok := false;  -- "abc" kabi noto'g'ri kiritish xatoga olib kelmaydi, shunchaki noto'g'ri javob
    end;

  elsif qtype = 'matching' then
    ok := (resp -> 'pairs') = (key -> 'pairs');   -- jsonb tengligi kalitlar tartibiga bog'liq emas
  end if;

  return query select ok, 'auto_graded'::public.grading_status;
end $$;

-- Ichki funksiyalar: mijozga berilmaydi.
revoke execute on function public.normalize_answer_text(text, boolean) from public, anon, authenticated;
revoke execute on function public.is_blank_response(jsonb) from public, anon, authenticated;
revoke execute on function public.grade_answer(public.question_type, jsonb, jsonb) from public, anon, authenticated;
