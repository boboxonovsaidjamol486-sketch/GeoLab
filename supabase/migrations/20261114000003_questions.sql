-- Phase 4 / 3: savollar. Eng muhim xavfsizlik qarori shu yerda:
--   * questions + question_options: foydalanuvchi o'qiy oladi (savol matni, variantlar)
--   * question_keys: to'g'ri javob VA tushuntirish. Foydalanuvchiga umuman berilmaydi.
--     Tekshirish faqat server tomonida (Phase 6: security definer funksiya).

create table public.questions (
  id           uuid primary key default gen_random_uuid(),
  section_id   uuid not null references public.sections (id) on delete restrict,
  topic_id     uuid,
  type         public.question_type not null,
  body         text not null check (length(btrim(body)) > 0),
  difficulty   public.difficulty_level not null default 'medium',
  points       numeric(6,2) not null default 1 check (points > 0),
  media_url    text,
  media_alt    text,                         -- rasm uchun matnli tavsif (accessibility)
  source       text,
  content_hash text not null,                -- takroriy savolni aniqlash: normallashtirilgan matn xeshi (import tizimi to'ldiradi)
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- mavzu bo'sh bo'lsa tekshirilmaydi; bo'lsa, o'sha bo'limniki bo'lishi shart
  constraint questions_topic_fk foreign key (topic_id, section_id) references public.topics (id, section_id),
  constraint questions_media_alt_chk check (media_url is null or media_alt is not null),
  unique (section_id, content_hash),
  unique (id, section_id)
);
create index questions_section_topic_idx on public.questions (section_id, topic_id) where is_published;
create index questions_section_difficulty_idx on public.questions (section_id, difficulty) where is_published;
create index questions_body_fts_idx on public.questions using gin (to_tsvector('simple', body));
create trigger questions_touch before update on public.questions for each row execute function public.touch_updated_at();

-- Variantlar. To'g'ri/noto'g'ri belgisi YO'Q (u question_keys da).
-- side: faqat "matching" uchun ('left' | 'right'); boshqa turlarda bo'sh.
create table public.question_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  side        text check (side in ('left', 'right')),
  position    smallint not null check (position >= 0),
  body        text not null check (length(btrim(body)) > 0),
  media_url   text
);
create unique index question_options_pos_uq on public.question_options (question_id, coalesce(side, ''), position);

-- Maxfiy kalitlar. answer shakli savol turiga qarab (trigger tekshiradi):
--   single_choice | image | true_false : {"option_id": "<uuid>"}
--   multiple_choice : {"option_ids": ["<uuid>", ...]}
--   short_answer    : {"accepted": ["javob1", "javob2"], "case_sensitive": false}
--   numerical       : {"value": 12.5, "tolerance": 0}
--   matching        : {"pairs": {"<left option uuid>": "<right option uuid>"}}
--   long_answer     : {} yoki {"rubric": "..."}  (avtomatik baholanmaydi => pending_review)
create table public.question_keys (
  question_id uuid primary key references public.questions (id) on delete cascade,
  answer      jsonb not null,
  explanation text
);

create function public.validate_question_key() returns trigger
language plpgsql set search_path = '' as $$
declare
  t public.question_type;
  a jsonb := new.answer;
  bad_ids int;
begin
  select type into t from public.questions where id = new.question_id;
  if t is null then raise exception 'question % not found', new.question_id; end if;

  if t in ('single_choice', 'image', 'true_false') then
    if jsonb_typeof(a -> 'option_id') is distinct from 'string' then
      raise exception 'answer.option_id (string) is required for type %', t;
    end if;
    if not exists (select 1 from public.question_options
                   where id = (a ->> 'option_id')::uuid and question_id = new.question_id) then
      raise exception 'answer.option_id does not belong to this question';
    end if;

  elsif t = 'multiple_choice' then
    if jsonb_typeof(a -> 'option_ids') is distinct from 'array' or jsonb_array_length(a -> 'option_ids') = 0 then
      raise exception 'answer.option_ids (non-empty array) is required for type multiple_choice';
    end if;
    select count(*) into bad_ids
    from jsonb_array_elements_text(a -> 'option_ids') as x(id)
    where not exists (select 1 from public.question_options o where o.id = x.id::uuid and o.question_id = new.question_id);
    if bad_ids > 0 then raise exception 'answer.option_ids contains options of another question'; end if;

  elsif t = 'short_answer' then
    if jsonb_typeof(a -> 'accepted') is distinct from 'array' or jsonb_array_length(a -> 'accepted') = 0 then
      raise exception 'answer.accepted (non-empty array) is required for type short_answer';
    end if;

  elsif t = 'numerical' then
    if jsonb_typeof(a -> 'value') is distinct from 'number' then
      raise exception 'answer.value (number) is required for type numerical';
    end if;
    if a ? 'tolerance' and (jsonb_typeof(a -> 'tolerance') is distinct from 'number' or (a ->> 'tolerance')::numeric < 0) then
      raise exception 'answer.tolerance must be a non-negative number';
    end if;

  elsif t = 'matching' then
    if jsonb_typeof(a -> 'pairs') is distinct from 'object' or a -> 'pairs' = '{}'::jsonb then
      raise exception 'answer.pairs (non-empty object) is required for type matching';
    end if;
  end if;
  return new;
end $$;
create trigger question_keys_validate before insert or update on public.question_keys
  for each row execute function public.validate_question_key();
