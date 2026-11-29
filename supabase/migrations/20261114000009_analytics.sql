-- Phase 7 / 9: natijalar tahlili. Hammasi SERVER tomonida hisoblanadi (brauzer faqat ko'rsatadi).
-- Funksiyalar security definer (maxfiy javob kalitiga tegmaydi, faqat list_mistakes kalitni o'qiydi) va HAR BIR so'rov
-- auth.uid() bo'yicha filtrlanadi: foydalanuvchi faqat o'z natijasini ko'radi. Buni tests/analytics.test.sql tekshiradi.
--
-- Ta'riflar (hujjatda ham yoziladi):
--   aniqlik (accuracy)   = olingan ball / avtomatik baholangan maksimal ball   (kutilayotgan long answer hisobga kirmaydi)
--   o'rtacha natija      = urinishlar aniqligining oddiy o'rtachasi
--   mavzu/qiyinlik aniqligi = to'g'ri javoblar / javob berilgan (avtomatik baholangan) savollar. Javobsizlar kirmaydi.
--   davr (kun/hafta/oy)  = foydalanuvchi vaqt zonasi bo'yicha (default Asia/Tashkent); hafta dushanbadan boshlanadi.
-- Faqat topshirilgan yoki muddati tugagan urinishlar hisoblanadi (davom etayotgani emas).

create function public._section_id(p_slug text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.sections where slug = p_slug and is_active
$$;
revoke execute on function public._section_id(text) from public, anon, authenticated;

-- ===== Umumiy ko'rinish (dashboard) =====
create function public.analytics_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  return jsonb_build_object(
    'totals', (
      select jsonb_build_object(
        'available_tests', (select count(*) from public.tests t
                            where t.question_count > 0 and ((t.is_published and t.created_by is null) or t.created_by = uid)),
        'attempts', count(r.attempt_id),
        'avg_score_percent', round(avg(r.accuracy_percent), 2),
        'accuracy_percent', round(sum(r.score) / nullif(sum(r.max_score - r.pending_points), 0) * 100, 2),
        'total_seconds', coalesce(sum(r.time_spent_seconds), 0))
      from public.results r where r.user_id = uid),
    'by_section', (
      select coalesce(jsonb_object_agg(s.slug, jsonb_build_object(
        'total_tests', (select count(*) from public.tests t where t.section_id = s.id and t.question_count > 0
                          and ((t.is_published and t.created_by is null) or t.created_by = uid)),
        'attempts', (select count(*) from public.results r where r.user_id = uid and r.section_id = s.id),
        'avg_score_percent', (select round(avg(r.accuracy_percent), 2) from public.results r where r.user_id = uid and r.section_id = s.id),
        'accuracy_percent', (select round(sum(r.score) / nullif(sum(r.max_score - r.pending_points), 0) * 100, 2)
                               from public.results r where r.user_id = uid and r.section_id = s.id),
        'topics_total', (select count(*) from public.topics tp where tp.section_id = s.id),
        'topics_practiced', (select count(distinct q.topic_id)
                               from public.answers a
                               join public.attempts at on at.id = a.attempt_id and at.user_id = uid and at.section_id = s.id and at.status <> 'in_progress'
                               join public.questions q on q.id = a.question_id
                              where q.topic_id is not null and not public.is_blank_response(a.response)))), '{}'::jsonb)
      from public.sections s where s.is_active),
    'recent', (
      select coalesce(jsonb_agg(x order by x.finished_at desc), '[]'::jsonb) from (
        select r.attempt_id, t.title, s.slug as section_slug, r.accuracy_percent, r.score, r.max_score, a.status, r.created_at as finished_at
          from public.results r join public.attempts a on a.id = r.attempt_id
          join public.tests t on t.id = a.test_id join public.sections s on s.id = r.section_id
         where r.user_id = uid order by r.created_at desc limit 5) x),
    'trend', (
      select coalesce(jsonb_agg(x order by x.finished_at), '[]'::jsonb) from (
        select r.accuracy_percent, r.created_at as finished_at from public.results r
         where r.user_id = uid and r.accuracy_percent is not null order by r.created_at desc limit 10) x),
    'active_attempts', (
      select coalesce(jsonb_agg(x order by x.started_at desc), '[]'::jsonb) from (
        select a.id as attempt_id, t.title as test_title, s.slug as section_slug, a.started_at, a.deadline_at
          from public.attempts a join public.tests t on t.id = a.test_id join public.sections s on s.id = a.section_id
         where a.user_id = uid and a.status = 'in_progress'
           and (a.deadline_at is null or a.deadline_at > now())) x),     -- muddati o'tganini "davom ettirish" deb taklif qilmaymiz
    'weak_topics', (
      select coalesce(jsonb_agg(to_jsonb(w)), '[]'::jsonb) from (
        select s.slug as section_slug, tp.title as topic_title, count(*) as answered,
               round(100.0 * count(*) filter (where a.is_correct) / count(*), 2) as accuracy_percent
          from public.answers a
          join public.attempts at on at.id = a.attempt_id and at.user_id = uid and at.status <> 'in_progress'
          join public.questions q on q.id = a.question_id
          join public.topics tp on tp.id = q.topic_id
          join public.sections s on s.id = at.section_id
         where a.grading = 'auto_graded' and not public.is_blank_response(a.response)
         group by s.slug, tp.id, tp.title
        having count(*) >= 3 and 100.0 * count(*) filter (where a.is_correct) / count(*) < 70
         order by accuracy_percent, answered desc limit 3) w)
  );
end $$;

-- ===== Bo'lim tahlili: mavzular, qiyinlik, urinishlar dinamikasi, tezlik =====
create function public.analytics_section(p_section text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  sid := public._section_id(p_section);
  if sid is null then raise exception 'geo:section_not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'summary', (
      select jsonb_build_object(
        'attempts', count(*),
        'avg_score_percent', round(avg(r.accuracy_percent), 2),
        'accuracy_percent', round(sum(r.score) / nullif(sum(r.max_score - r.pending_points), 0) * 100, 2),
        'total_seconds', coalesce(sum(r.time_spent_seconds), 0),
        'avg_seconds_per_question', round(sum(r.time_spent_seconds)::numeric
            / nullif(sum(r.correct_count + r.wrong_count + r.unanswered_count + r.pending_review_count), 0), 1))
      from public.results r where r.user_id = uid and r.section_id = sid),
    'topics', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.wrong desc, x.accuracy_percent nulls last, x.title), '[]'::jsonb) from (
        select tp.id as topic_id, coalesce(tp.title, 'Mavzusiz') as title,
               count(*) filter (where a.grading = 'auto_graded' and not public.is_blank_response(a.response)) as answered,
               count(*) filter (where a.is_correct) as correct,
               count(*) filter (where a.is_correct is false and not public.is_blank_response(a.response)) as wrong,
               round(100.0 * count(*) filter (where a.is_correct)
                     / nullif(count(*) filter (where a.grading = 'auto_graded' and not public.is_blank_response(a.response)), 0), 2) as accuracy_percent
          from public.answers a
          join public.attempts at on at.id = a.attempt_id and at.user_id = uid and at.section_id = sid and at.status <> 'in_progress'
          join public.questions q on q.id = a.question_id
          left join public.topics tp on tp.id = q.topic_id
         group by tp.id, tp.title
        having count(*) filter (where a.grading = 'auto_graded' and not public.is_blank_response(a.response)) > 0) x),
    'difficulty', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.ord), '[]'::jsonb) from (
        select q.difficulty, case q.difficulty when 'easy' then 1 when 'medium' then 2 else 3 end as ord,
               count(*) as answered, count(*) filter (where a.is_correct) as correct,
               round(100.0 * count(*) filter (where a.is_correct) / count(*), 2) as accuracy_percent
          from public.answers a
          join public.attempts at on at.id = a.attempt_id and at.user_id = uid and at.section_id = sid and at.status <> 'in_progress'
          join public.questions q on q.id = a.question_id
         where a.grading = 'auto_graded' and not public.is_blank_response(a.response)
         group by q.difficulty) x),
    'trend', (   -- testlar orasidagi o'zgarish: har bir urinish va oldingisiga nisbatan farq
      select coalesce(jsonb_agg(to_jsonb(x) order by x.finished_at), '[]'::jsonb) from (
        select * from (
          select r.attempt_id, t.title, r.accuracy_percent, r.created_at as finished_at,
                 round(r.accuracy_percent - lag(r.accuracy_percent) over (order by r.created_at), 2) as delta
            from public.results r join public.attempts a on a.id = r.attempt_id join public.tests t on t.id = a.test_id
           where r.user_id = uid and r.section_id = sid and r.accuracy_percent is not null
        ) y order by finished_at desc limit 10) x)
  );
end $$;

-- ===== Davrlar bo'yicha progress (kunlik / haftalik / oylik) =====
create function public.analytics_progress(p_section text, p_period text default 'day', p_limit int default 14, p_tz text default 'Asia/Tashkent')
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid; step interval;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  if p_period not in ('day', 'week', 'month') or p_limit is null or p_limit not between 1 and 120
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'geo:bad_request' using errcode = '22023';
  end if;
  sid := public._section_id(p_section);
  if sid is null then raise exception 'geo:section_not_found' using errcode = 'P0002'; end if;
  step := case p_period when 'day' then interval '1 day' when 'week' then interval '1 week' else interval '1 month' end;

  -- Faolsiz davrlar ham qatorda bo'ladi (grafikda bo'shliq ko'rinsin)
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'period_start', to_char(p.start, 'YYYY-MM-DD'),
             'attempts', coalesce(g.attempts, 0),
             'questions_answered', coalesce(g.answered, 0),
             'accuracy_percent', g.accuracy,
             'seconds', coalesce(g.seconds, 0)) order by p.start), '[]'::jsonb)
    from (select date_trunc(p_period, now() at time zone p_tz) - step * n as start from generate_series(0, p_limit - 1) n) p
    left join (
      select date_trunc(p_period, r.created_at at time zone p_tz) as start,
             count(*) as attempts, sum(r.correct_count + r.wrong_count) as answered,
             round(sum(r.score) / nullif(sum(r.max_score - r.pending_points), 0) * 100, 2) as accuracy,
             sum(r.time_spent_seconds) as seconds
        from public.results r where r.user_id = uid and r.section_id = sid
       group by 1) g on g.start = p.start
  );
end $$;

-- ===== Xatolar daftari / xatolar tarixi =====
-- Foydalanuvchi TOPSHIRGAN urinishlarda noto'g'ri javob bergan savollar. Kalit va tushuntirish shu yerda ko'rsatiladi:
-- savol allaqachon topshirilgan urinishda ko'rilgani uchun bu oshkor qilish emas (get_attempt_review kabi).
-- resolved = savolga eng oxirgi javob to'g'ri bo'lgan.
create function public.list_mistakes(p_section text, p_include_resolved boolean default false, p_limit int default 20, p_offset int default 0)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid;
begin
  if uid is null then raise exception 'geo:not_authenticated' using errcode = '28000'; end if;
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then
    raise exception 'geo:bad_request' using errcode = '22023';
  end if;
  sid := public._section_id(p_section);
  if sid is null then raise exception 'geo:section_not_found' using errcode = 'P0002'; end if;

  return (
    with ans as (
      select a.question_id, a.is_correct, a.response, r.created_at as at_time
        from public.answers a
        join public.attempts at on at.id = a.attempt_id and at.user_id = uid and at.section_id = sid and at.status <> 'in_progress'
        join public.results r on r.attempt_id = at.id
       where a.grading = 'auto_graded' and not public.is_blank_response(a.response)),
    agg as (
      select question_id,
             count(*) filter (where is_correct is false) as times_wrong,
             count(*) filter (where is_correct) as times_correct,
             max(at_time) filter (where is_correct is false) as last_wrong_at,
             (array_agg(response order by at_time desc) filter (where is_correct is false))[1] as last_wrong_response,
             (array_agg(is_correct order by at_time desc))[1] as resolved
        from ans group by question_id
      having count(*) filter (where is_correct is false) > 0),
    filtered as (select * from agg where p_include_resolved or resolved is false)
    select jsonb_build_object(
      'total', (select count(*) from filtered),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', q.id, 'type', q.type, 'body', q.body, 'points', q.points, 'media_url', q.media_url, 'media_alt', q.media_alt,
          'topic_title', tp.title,
          'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'side', o.side, 'position', o.position, 'body', o.body)
                                                order by o.side nulls first, o.position), '[]'::jsonb)
                      from public.question_options o where o.question_id = q.id),
          'times_wrong', f.times_wrong, 'times_correct', f.times_correct, 'last_wrong_at', f.last_wrong_at,
          'response', f.last_wrong_response, 'is_correct', false, 'grading', 'auto_graded', 'points_awarded', 0,
          'resolved', f.resolved, 'correct_answer', k.answer, 'explanation', k.explanation
        ) order by f.resolved, f.last_wrong_at desc)
        from (select * from filtered order by resolved, last_wrong_at desc limit p_limit offset p_offset) f
        join public.questions q on q.id = f.question_id
        left join public.topics tp on tp.id = q.topic_id
        left join public.question_keys k on k.question_id = q.id), '[]'::jsonb))
  );
end $$;

revoke execute on function public.analytics_overview(), public.analytics_section(text),
  public.analytics_progress(text, text, int, text), public.list_mistakes(text, boolean, int, int) from public, anon;
grant execute on function public.analytics_overview(), public.analytics_section(text),
  public.analytics_progress(text, text, int, text), public.list_mistakes(text, boolean, int, int) to authenticated;
