-- Phase 8: savollarni import qilish (server tomoni).
--
-- Arxitektura:
--   brauzer ──JWT──> Edge Function (import-questions) ──service_role──> public.import_questions()
--   * Brauzer bazaga savol YOZA OLMAYDI (questions/question_options/question_keys ga INSERT huquqi yo'q: 6-migratsiya).
--   * import_questions() faqat service_role chaqira oladi. Uni Edge Function chaqiradi, u esa avval foydalanuvchi JWT sini
--     tekshiradi va foydalanuvchi question_importers ro'yxatida ekanini aniqlaydi.
--   * Himoya ikki qavatli: funksiyaning o'zi ham p_user importer ekanini QAYTA tekshiradi (Edge Function xato qilsa ham).
--
-- Importer qo'shish (faqat loyiha egasi, SQL Editor'da):
--   insert into public.question_importers (user_id) select id from auth.users where email = 'siz@pochta.uz';

-- ===== Importerlar ro'yxati =====
create table public.question_importers (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.question_importers enable row level security;   -- siyosat ham, huquq ham yo'q: mijozga ko'rinmaydi
revoke all on public.question_importers from anon, authenticated;
grant select on public.question_importers to service_role;

-- ===== Import jurnali: kim, qachon, nima yukladi, natija nima bo'ldi =====
create table public.question_imports (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users (id) on delete set null,
  section_id    uuid not null references public.sections (id) on delete restrict,
  filename      text,
  source_format text not null check (source_format in ('json', 'docx', 'pdf')),
  status        text not null check (status in ('completed', 'completed_with_errors', 'rolled_back', 'nothing_imported')),
  atomic        boolean not null default false,
  total         int not null check (total >= 0),
  inserted      int not null check (inserted >= 0),
  duplicates    int not null check (duplicates >= 0),
  failed        int not null check (failed >= 0),
  report        jsonb not null,
  created_at    timestamptz not null default now()
);
create index question_imports_section_idx on public.question_imports (section_id, created_at desc);
alter table public.question_imports enable row level security;
revoke all on public.question_imports from anon, authenticated;
grant select on public.question_imports to service_role;

-- ===== Asosiy funksiya =====
-- p_questions: [{ "index": 0, "content_hash": "<sha256 hex>", "question": <schema.js validateQuestion().value> }, ...]
--   question.options = [{side, position, body}], question.answer = indekslar shaklida ({optionIndex} | {optionIndexes} | ...).
--   Funksiya indekslarni yangi yaratilgan variant UUID larga aylantirib, question_keys ga yozadi.
-- p_options: {"filename": "...", "source_format": "json|docx|pdf", "atomic": true|false}
--   atomic=false (standart): har bir savol o'z savepoint'ida; bittasi xato bo'lsa faqat o'sha savol tushmaydi.
--   atomic=true: bitta xato bo'lsa HAMMASI bekor qilinadi (bazaga hech narsa yozilmaydi).
-- Qaytadi: { import_id, status, total, inserted, duplicates, failed, items: [{index, status, question_id?, reason?}] }
create function public.import_questions(p_user uuid, p_section text, p_questions jsonb, p_options jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_section  uuid;
  v_atomic   boolean := coalesce((p_options ->> 'atomic')::boolean, false);
  v_format   text := coalesce(p_options ->> 'source_format', 'json');
  v_items    jsonb := '[]'::jsonb;
  v_import   uuid := gen_random_uuid();
  item       jsonb;
  q          jsonb;
  a          jsonb;
  t          public.question_type;
  v_idx      int;
  v_hash     text;
  v_topic    uuid;
  v_qid      uuid;
  v_key      jsonb;
  v_n        int;
  n_ins      int := 0;
  n_dup      int := 0;
  n_fail     int := 0;
  v_status   text;
begin
  -- 1) Kim chaqirdi? (Edge Function tekshirgan bo'lsa ham, bu yerda qayta tekshiramiz.)
  if p_user is null or not exists (select 1 from public.question_importers where user_id = p_user) then
    raise exception 'geo:not_importer' using errcode = '42501';
  end if;
  -- 2) Bo'lim: bitta chaqiruv = bitta bo'lim (bo'limlar aralashmaydi).
  select id into v_section from public.sections where slug = p_section and is_active;
  if v_section is null then raise exception 'geo:bad_section' using errcode = '22023'; end if;
  if jsonb_typeof(p_questions) is distinct from 'array' or jsonb_array_length(p_questions) = 0 or jsonb_array_length(p_questions) > 500 then
    raise exception 'geo:bad_payload' using errcode = '22023';
  end if;
  if v_format not in ('json', 'docx', 'pdf') then raise exception 'geo:bad_payload' using errcode = '22023'; end if;

  begin   -- tashqi blok: atomic rejimida hammasini qaytarish uchun
    for item in select value from jsonb_array_elements(p_questions) loop
      v_idx := coalesce((item ->> 'index')::int, -1);
      v_qid := null;
      begin   -- ichki blok = savepoint: shu savolning xatosi boshqalarga ta'sir qilmaydi
        q      := item -> 'question';
        v_hash := item ->> 'content_hash';
        if jsonb_typeof(q) is distinct from 'object' then raise exception 'geo:bad_question'; end if;
        if v_hash is null or v_hash !~ '^[0-9a-f]{64}$' then raise exception 'geo:bad_hash'; end if;
        t := (q ->> 'type')::public.question_type;                 -- noto'g'ri tur: enum rad etadi
        if length(btrim(coalesce(q ->> 'body', ''))) = 0 or length(q ->> 'body') > 5000 then raise exception 'geo:bad_body'; end if;
        if coalesce((q ->> 'points')::numeric, 1) <= 0 or coalesce((q ->> 'points')::numeric, 1) > 100 then raise exception 'geo:bad_points'; end if;

        v_topic := null;
        if q ->> 'topic' is not null then
          -- Mavzu FAQAT shu bo'limniki bo'lishi mumkin (boshqa bo'lim mavzusi topilmaydi).
          select id into v_topic from public.topics where section_id = v_section and slug = q ->> 'topic';
          if v_topic is null then raise exception 'geo:unknown_topic:%', q ->> 'topic'; end if;
        end if;

        insert into public.questions (section_id, topic_id, type, body, difficulty, points, media_url, media_alt, source, content_hash)
        values (v_section, v_topic, t, q ->> 'body',
                coalesce(q ->> 'difficulty', 'medium')::public.difficulty_level,
                coalesce((q ->> 'points')::numeric, 1),
                q -> 'media' ->> 'url', q -> 'media' ->> 'alt', nullif(btrim(q ->> 'source'), ''), v_hash)
        on conflict (section_id, content_hash) do nothing
        returning id into v_qid;

        if v_qid is null then   -- shu bo'limda bunday savol allaqachon bor: xato emas, "takroriy"
          n_dup := n_dup + 1;
          v_items := v_items || jsonb_build_object('index', v_idx, 'status', 'duplicate', 'reason', 'Bazada allaqachon mavjud');
          continue;
        end if;

        insert into public.question_options (question_id, side, position, body)
        select v_qid, o ->> 'side', (o ->> 'position')::smallint, o ->> 'body'
        from jsonb_array_elements(coalesce(q -> 'options', '[]'::jsonb)) o;

        -- To'g'ri javobni variant UUID lariga aylantirish (indeks -> uuid)
        a := q -> 'answer';
        if jsonb_typeof(a) is distinct from 'object' then raise exception 'geo:missing_answer'; end if;
        if t in ('single_choice', 'image', 'true_false') then
          select jsonb_build_object('option_id', o.id) into v_key
          from public.question_options o
          where o.question_id = v_qid and o.side is null and o.position = (a ->> 'optionIndex')::int;
        elsif t = 'multiple_choice' then
          select jsonb_build_object('option_ids', jsonb_agg(o.id order by o.position)), count(*) into v_key, v_n
          from public.question_options o
          where o.question_id = v_qid and o.side is null
            and o.position in (select x::int from jsonb_array_elements_text(a -> 'optionIndexes') x);
          if v_n is distinct from jsonb_array_length(a -> 'optionIndexes') then v_key := null; end if;
        elsif t = 'short_answer' then
          v_key := jsonb_build_object('accepted', a -> 'accepted', 'case_sensitive', coalesce((a ->> 'caseSensitive')::boolean, false));
        elsif t = 'numerical' then
          v_key := jsonb_build_object('value', (a ->> 'value')::numeric, 'tolerance', coalesce((a ->> 'tolerance')::numeric, 0));
        elsif t = 'matching' then
          select jsonb_object_agg(l.id::text, r.id::text), count(*) into v_key, v_n
          from jsonb_array_elements(a -> 'pairs') p
          join public.question_options l on l.question_id = v_qid and l.side = 'left'  and l.position = (p ->> 0)::int
          join public.question_options r on r.question_id = v_qid and r.side = 'right' and r.position = (p ->> 1)::int;
          if v_n is distinct from jsonb_array_length(a -> 'pairs') then v_key := null; end if;
          v_key := case when v_key is null then null else jsonb_build_object('pairs', v_key) end;
        elsif t = 'long_answer' then
          v_key := jsonb_strip_nulls(jsonb_build_object('rubric', a ->> 'rubric'));
        end if;
        if v_key is null then raise exception 'geo:missing_answer'; end if;

        insert into public.question_keys (question_id, answer, explanation)
        values (v_qid, v_key, nullif(btrim(coalesce(q ->> 'explanation', '')), ''));   -- trigger shaklni yana tekshiradi

        n_ins := n_ins + 1;
        v_items := v_items || jsonb_build_object('index', v_idx, 'status', 'inserted', 'question_id', v_qid);
      exception when others then
        -- Savepoint avtomatik qaytariladi: yarim yozilgan savol (variantlarsiz) bazada qolmaydi.
        n_fail := n_fail + 1;
        v_items := v_items || jsonb_build_object('index', v_idx, 'status', 'failed', 'reason', left(sqlerrm, 300));
      end;
    end loop;

    if v_atomic and n_fail > 0 then raise exception 'geo:atomic_rollback' using errcode = 'GL001'; end if;
  exception when sqlstate 'GL001' then
    -- Hamma savol yozuvi qaytarildi. Hisobotda "inserted" holatlari "rolled_back" ga o'zgartiriladi.
    n_ins := 0;
    select coalesce(jsonb_agg(case when e ->> 'status' = 'inserted'
                                   then (e - 'question_id') || '{"status":"rolled_back","reason":"Boshqa savol xato bergani uchun bekor qilindi (atomic)"}'::jsonb
                                   else e end order by (e ->> 'index')::int), '[]'::jsonb)
      into v_items from jsonb_array_elements(v_items) e;
  end;

  v_status := case when v_atomic and n_fail > 0 then 'rolled_back'
                   when n_fail > 0 then 'completed_with_errors'
                   when n_ins = 0 then 'nothing_imported'
                   else 'completed' end;

  insert into public.question_imports (id, user_id, section_id, filename, source_format, status, atomic, total, inserted, duplicates, failed, report)
  values (v_import, p_user, v_section, left(p_options ->> 'filename', 200), v_format, v_status, v_atomic,
          jsonb_array_length(p_questions), n_ins, n_dup, n_fail,
          jsonb_build_object('items', v_items));

  return jsonb_build_object('import_id', v_import, 'status', v_status, 'total', jsonb_array_length(p_questions),
                            'inserted', n_ins, 'duplicates', n_dup, 'failed', n_fail, 'items', v_items);
end $$;

-- Faqat service_role (Edge Function). anon va authenticated chaqira olmaydi.
revoke execute on function public.import_questions(uuid, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.import_questions(uuid, text, jsonb, jsonb) to service_role;
