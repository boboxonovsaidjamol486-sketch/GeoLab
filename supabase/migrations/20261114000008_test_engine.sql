-- Phase 6 / 8: test mexanizmi (server funksiyalari). Barcha muhim qoidalar shu yerda, brauzerga ishonilmaydi:
--   * start_attempt      : testni boshlaydi yoki davom etayotganini qaytaradi (sahifa yangilansa javoblar yo'qolmaydi)
--   * get_attempt        : savollar + saqlangan javoblar + SERVER vaqti. To'g'ri javob va tushuntirish YO'Q.
--   * save_answers       : javoblarni paketli saqlaydi (internet uzilsa mijoz navbatga yig'ib, keyin yuboradi)
--   * submit_attempt     : topshiradi, baholaydi, natijani yozadi (qayta chaqirilsa ham bir xil natija: idempotent)
--   * get_attempt_review : FAQAT topshirilgandan keyin: to'g'ri javob + tushuntirish
--   * create_mixed_test  : aralash test / vaqtli imtihon tuzadi (savollarni server tanlaydi)
-- Funksiyalar security definer: RLS ni chetlab o'tadi, shuning uchun har birida egalik (auth.uid()) qo'lda tekshiriladi.
-- Xato kodlari "geo:..." ko'rinishida; mijoz ularni tushunarli matnga aylantiradi.
--
-- Vaqt qoidasi: muddat (deadline_at) o'tgach 30 soniya "tarmoq kechikishi" imkoni (grace) beriladi.
-- Shu ichida kelgan javoblar qabul qilinadi, undan keyingilari e'tiborga olinmaydi.

-- ===== Ichki funksiyalar (mijozga berilmaydi) =====
create function public._upsert_answers(p_attempt uuid, p_test uuid, p_items jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 200 then
    raise exception 'geo:bad_payload' using errcode = '22023';
  end if;
  -- Har bir element to'liq holat bo'lishi shart (savol, javob, belgi): faqat belgi yuborilsa javob o'chib ketmasligi uchun.
  if exists (select 1 from jsonb_array_elements(p_items) x
             where jsonb_typeof(x) <> 'object' or not (x ? 'question_id') or not (x ? 'response') or not (x ? 'is_flagged')
                or jsonb_typeof(x -> 'is_flagged') <> 'boolean') then
    raise exception 'geo:bad_payload' using errcode = '22023';
  end if;
  insert into public.answers (attempt_id, question_id, response, is_flagged)
  select p_attempt, (x ->> 'question_id')::uuid, x -> 'response', (x ->> 'is_flagged')::boolean
  from jsonb_array_elements(p_items) x
  join public.test_questions tq on tq.test_id = p_test and tq.question_id = (x ->> 'question_id')::uuid  -- testda yo'q savol e'tiborga olinmaydi
  on conflict (attempt_id, question_id) do update
    set response = excluded.response, is_flagged = excluded.is_flagged;
  get diagnostics n = row_count;
  return n;
end $$;

create function public._result_json(p_attempt uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select (to_jsonb(r) - 'user_id') || jsonb_build_object('status', a.status)
  from public.results r join public.attempts a on a.id = r.attempt_id
  where r.attempt_id = p_attempt
$$;

-- Urinishni yopadi: javobsiz savollarga qator qo'shadi, baholaydi, natijani yozadi.
create function public._finalize_attempt(p_attempt uuid, p_status public.attempt_status) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  att public.attempts;
  v_max numeric; v_score numeric; v_correct int; v_wrong int; v_unans int; v_pending int; v_pend_pts numeric; v_spent int;
  v_end timestamptz;
begin
  select * into att from public.attempts where id = p_attempt for update;
  if att.status <> 'in_progress' then return public._result_json(att.id); end if;   -- idempotent

  insert into public.answers (attempt_id, question_id)
  select att.id, tq.question_id from public.test_questions tq where tq.test_id = att.test_id
  on conflict do nothing;

  with g as (
    select ans.question_id, tq.points, x.is_correct, x.grading, (k.question_id is null) as no_key
    from public.answers ans
    join public.test_questions tq on tq.test_id = att.test_id and tq.question_id = ans.question_id
    join public.questions q on q.id = ans.question_id
    left join public.question_keys k on k.question_id = ans.question_id
    left join lateral public.grade_answer(q.type, k.answer, ans.response) x on k.question_id is not null
    where ans.attempt_id = att.id
  )
  update public.answers ans
     set grading = case when g.no_key then 'pending_review' else g.grading end,   -- kaliti yo'q savol jimgina 0 ball olmaydi: tekshiruvga qoladi
         is_correct = g.is_correct,
         points_awarded = case when g.no_key or g.grading = 'pending_review' then null
                               when g.is_correct then g.points else 0 end
    from g
   where ans.attempt_id = att.id and ans.question_id = g.question_id;

  select coalesce(sum(points_awarded), 0),
         count(*) filter (where is_correct is true),
         count(*) filter (where grading = 'auto_graded' and is_correct is false and not public.is_blank_response(response)),
         count(*) filter (where public.is_blank_response(response)),
         count(*) filter (where grading = 'pending_review')
    into v_score, v_correct, v_wrong, v_unans, v_pending
    from public.answers where attempt_id = att.id;
  select coalesce(sum(points), 0) into v_max from public.test_questions where test_id = att.test_id;
  select coalesce(sum(tq.points), 0) into v_pend_pts
    from public.answers a join public.test_questions tq on tq.test_id = att.test_id and tq.question_id = a.question_id
   where a.attempt_id = att.id and a.grading = 'pending_review';

  v_end := case when p_status = 'expired' then least(now(), coalesce(att.deadline_at, now())) else now() end;
  v_spent := greatest(0, extract(epoch from (v_end - att.started_at))::int);

  insert into public.results (attempt_id, user_id, section_id, score, max_score, correct_count, wrong_count, unanswered_count, pending_review_count, pending_points, time_spent_seconds)
  values (att.id, att.user_id, att.section_id, v_score, v_max, v_correct, v_wrong, v_unans, v_pending, v_pend_pts, v_spent);
  update public.attempts set status = p_status, submitted_at = v_end where id = att.id;
  return public._result_json(att.id);
end $$;

-- ===== Mijozga ochiq funksiyalar =====
create function public.start_attempt(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.tests; att public.attempts;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  select * into t from public.tests
   where id = p_test_id and ((is_published and created_by is null) or created_by = uid);
  if not found then raise exception 'geo:test_not_found' using errcode = 'P0002'; end if;
  if t.question_count = 0 then raise exception 'geo:test_empty' using errcode = 'P0002'; end if;

  select * into att from public.attempts where user_id = uid and test_id = t.id and status = 'in_progress' for update;
  if found then
    if att.deadline_at is not null and now() > att.deadline_at then
      perform public._finalize_attempt(att.id, 'expired');      -- eskisini yopamiz, yangisini ochamiz
    else
      return jsonb_build_object('attempt_id', att.id, 'resumed', true);
    end if;
  end if;

  begin
    insert into public.attempts (user_id, test_id, section_id, attempt_no, deadline_at)
    values (uid, t.id, t.section_id,
            coalesce((select max(attempt_no) from public.attempts where user_id = uid and test_id = t.id), 0) + 1,
            case when t.time_limit_seconds is null then null else now() + make_interval(secs => t.time_limit_seconds) end)
    returning * into att;
  exception when unique_violation then   -- ikki tab bir vaqtda boshlasa: mavjudini qaytaramiz
    select * into att from public.attempts where user_id = uid and test_id = t.id and status = 'in_progress';
    return jsonb_build_object('attempt_id', att.id, 'resumed', true);
  end;
  return jsonb_build_object('attempt_id', att.id, 'resumed', false);
end $$;

create function public.get_attempt(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); att public.attempts; t public.tests;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  select * into att from public.attempts where id = p_attempt and user_id = uid for update;
  if not found then raise exception 'geo:attempt_not_found' using errcode = 'P0002'; end if;
  if att.status = 'in_progress' and att.deadline_at is not null and now() > att.deadline_at + interval '30 seconds' then
    perform public._finalize_attempt(att.id, 'expired');
    select * into att from public.attempts where id = att.id;
  end if;
  select * into t from public.tests where id = att.test_id;

  return jsonb_build_object(
    'attempt', jsonb_build_object('id', att.id, 'test_id', att.test_id, 'section_id', att.section_id, 'status', att.status,
                                  'attempt_no', att.attempt_no, 'started_at', att.started_at, 'deadline_at', att.deadline_at,
                                  'server_now', now()),
    'test', jsonb_build_object('title', t.title, 'kind', t.kind, 'difficulty', t.difficulty,
                               'time_limit_seconds', t.time_limit_seconds, 'question_count', t.question_count, 'total_points', t.total_points),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', q.id, 'type', q.type, 'body', q.body, 'points', tq.points, 'position', tq.position,
               'media_url', q.media_url, 'media_alt', q.media_alt,
               'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'side', o.side, 'position', o.position, 'body', o.body, 'media_url', o.media_url)
                                                     order by o.side nulls first, o.position), '[]'::jsonb)
                           from public.question_options o where o.question_id = q.id)
             ) order by tq.position), '[]'::jsonb)
      from public.test_questions tq join public.questions q on q.id = tq.question_id where tq.test_id = att.test_id),
    'answers', (select coalesce(jsonb_object_agg(a.question_id, jsonb_build_object('response', a.response, 'is_flagged', a.is_flagged)), '{}'::jsonb)
                from public.answers a where a.attempt_id = att.id),
    'result', public._result_json(att.id)
  );
end $$;

create function public.save_answers(p_attempt uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); att public.attempts; n int := 0;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  select * into att from public.attempts where id = p_attempt and user_id = uid for update;
  if not found then raise exception 'geo:attempt_not_found' using errcode = 'P0002'; end if;
  if att.status = 'in_progress' and att.deadline_at is not null and now() > att.deadline_at + interval '30 seconds' then
    perform public._finalize_attempt(att.id, 'expired');
    return jsonb_build_object('saved', 0, 'closed', true, 'server_now', now());
  end if;
  if att.status <> 'in_progress' then
    return jsonb_build_object('saved', 0, 'closed', true, 'server_now', now());
  end if;
  n := public._upsert_answers(att.id, att.test_id, p_items);
  return jsonb_build_object('saved', n, 'closed', false, 'server_now', now());
end $$;

create function public.submit_attempt(p_attempt uuid, p_items jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); att public.attempts; past boolean; late boolean;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  select * into att from public.attempts where id = p_attempt and user_id = uid for update;
  if not found then raise exception 'geo:attempt_not_found' using errcode = 'P0002'; end if;
  if att.status <> 'in_progress' then return public._result_json(att.id); end if;   -- qayta topshirish: o'sha natija

  past := att.deadline_at is not null and now() > att.deadline_at;
  late := att.deadline_at is not null and now() > att.deadline_at + interval '30 seconds';
  if p_items is not null and not late then
    perform public._upsert_answers(att.id, att.test_id, p_items);
  end if;
  return public._finalize_attempt(att.id, (case when past then 'expired' else 'submitted' end)::public.attempt_status);
end $$;

-- To'g'ri javob va tushuntirish: faqat topshirilgan urinish egasiga.
create function public.get_attempt_review(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); att public.attempts; t public.tests;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  select * into att from public.attempts where id = p_attempt and user_id = uid;
  if not found then raise exception 'geo:attempt_not_found' using errcode = 'P0002'; end if;
  if att.status = 'in_progress' then raise exception 'geo:attempt_not_finished' using errcode = 'P0001'; end if;
  select * into t from public.tests where id = att.test_id;
  return jsonb_build_object(
    'result', public._result_json(att.id),
    'test', jsonb_build_object('title', t.title, 'kind', t.kind),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', q.id, 'type', q.type, 'body', q.body, 'position', tq.position, 'points', tq.points,
               'media_url', q.media_url, 'media_alt', q.media_alt,
               'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'side', o.side, 'position', o.position, 'body', o.body)
                                                     order by o.side nulls first, o.position), '[]'::jsonb)
                           from public.question_options o where o.question_id = q.id),
               'response', a.response, 'is_flagged', coalesce(a.is_flagged, false),
               'is_correct', a.is_correct, 'grading', a.grading, 'points_awarded', a.points_awarded,
               'correct_answer', k.answer, 'explanation', k.explanation
             ) order by tq.position), '[]'::jsonb)
      from public.test_questions tq
      join public.questions q on q.id = tq.question_id
      left join public.answers a on a.attempt_id = att.id and a.question_id = tq.question_id
      left join public.question_keys k on k.question_id = tq.question_id
      where tq.test_id = att.test_id)
  );
end $$;

-- Aralash test / vaqtli imtihon: savollarni server tasodifiy tanlaydi (faqat javob kaliti bor savollar).
create function public.create_mixed_test(
  p_section_slug text, p_count int,
  p_topic_slugs text[] default null, p_difficulty public.difficulty_level default null,
  p_time_limit_seconds int default null, p_kind public.test_kind default 'mixed'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sec public.sections; tid uuid; n int; v_limit int; v_title text; v_topic uuid;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  if p_kind not in ('mixed', 'timed_exam') then raise exception 'geo:bad_request' using errcode = '22023'; end if;
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'geo:bad_request' using errcode = '22023'; end if;
  if p_time_limit_seconds is not null and p_time_limit_seconds not between 60 and 14400 then raise exception 'geo:bad_request' using errcode = '22023'; end if;
  select * into sec from public.sections where slug = p_section_slug and is_active;
  if not found then raise exception 'geo:section_not_found' using errcode = 'P0002'; end if;
  -- suiiste'molga qarshi: bir foydalanuvchi sutkada 50 tagacha shaxsiy test yarata oladi
  if (select count(*) from public.tests where created_by = uid and created_at > now() - interval '1 day') >= 50 then
    raise exception 'geo:too_many_tests' using errcode = 'P0001';
  end if;

  v_limit := case when p_kind = 'timed_exam' then coalesce(p_time_limit_seconds, p_count * 60) else p_time_limit_seconds end;
  v_title := case when p_kind = 'timed_exam' then 'Vaqtli imtihon' else 'Aralash test' end || ' · ' || sec.short_title;

  -- aynan bitta mavzu tanlangan bo'lsa, test shu mavzuga bog'lanadi (testni boshlashdan oldin mavzu ko'rsatiladi)
  if p_topic_slugs is not null and array_length(p_topic_slugs, 1) = 1 then
    select id into v_topic from public.topics where section_id = sec.id and slug = p_topic_slugs[1];
  end if;
  insert into public.tests (section_id, topic_id, title, kind, difficulty, time_limit_seconds, created_by)
  values (sec.id, v_topic, v_title, p_kind, p_difficulty, v_limit, uid) returning id into tid;

  insert into public.test_questions (test_id, question_id, section_id, position)
  select tid, s.id, sec.id, row_number() over ()
  from (select q.id from public.questions q
        left join public.topics tp on tp.id = q.topic_id
        where q.section_id = sec.id and q.is_published
          and exists (select 1 from public.question_keys k where k.question_id = q.id)
          and (p_difficulty is null or q.difficulty = p_difficulty)
          and (p_topic_slugs is null or tp.slug = any (p_topic_slugs))
        order by random() limit p_count) s;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'geo:no_questions' using errcode = 'P0002'; end if;   -- bo'sh test qolmasligi uchun butun amal bekor bo'ladi
  return tid;
end $$;

-- ===== Huquqlar =====
revoke execute on function public._upsert_answers(uuid, uuid, jsonb), public._result_json(uuid), public._finalize_attempt(uuid, public.attempt_status)
  from public, anon, authenticated;
revoke execute on function public.start_attempt(uuid), public.get_attempt(uuid), public.save_answers(uuid, jsonb),
  public.submit_attempt(uuid, jsonb), public.get_attempt_review(uuid),
  public.create_mixed_test(text, int, text[], public.difficulty_level, int, public.test_kind) from public, anon;
grant execute on function public.start_attempt(uuid), public.get_attempt(uuid), public.save_answers(uuid, jsonb),
  public.submit_attempt(uuid, jsonb), public.get_attempt_review(uuid),
  public.create_mixed_test(text, int, text[], public.difficulty_level, int, public.test_kind) to authenticated;
