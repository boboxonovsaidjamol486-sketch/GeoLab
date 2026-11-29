-- Phase 4 / 4: testlar, urinishlar, javoblar, natijalar.
-- Bo'limlar mustaqilligi kompozit FK lar bilan DB darajasida kafolatlanadi:
--   test_questions: savol va test bir xil bo'limda bo'lishi shart.
--   attempts/results: urinish bo'limi test bo'limi bilan bir xil.

create table public.tests (
  id                 uuid primary key default gen_random_uuid(),
  section_id         uuid not null references public.sections (id) on delete restrict,
  topic_id           uuid,                            -- bitta mavzu bo'yicha test; aralash testda bo'sh
  title              text not null check (length(btrim(title)) > 0),
  description        text,
  kind               public.test_kind not null default 'practice',
  difficulty         public.difficulty_level,
  time_limit_seconds int check (time_limit_seconds is null or time_limit_seconds > 0),
  question_count     int not null default 0,          -- trigger yuritadi
  total_points       numeric(8,2) not null default 0, -- trigger yuritadi
  created_by         uuid references auth.users (id) on delete cascade, -- bo'sh = umumiy (tayyor) test; to'la = foydalanuvchining shaxsiy (aralash/imtihon) testi
  is_published       boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint tests_topic_fk foreign key (topic_id, section_id) references public.topics (id, section_id),
  unique (id, section_id)
);
create index tests_section_idx on public.tests (section_id, kind) where is_published;
create index tests_owner_idx on public.tests (created_by) where created_by is not null;
create trigger tests_touch before update on public.tests for each row execute function public.touch_updated_at();

create table public.test_questions (
  test_id     uuid not null,
  question_id uuid not null,
  section_id  uuid not null,
  position    int not null check (position > 0),
  points      numeric(6,2) check (points > 0),  -- savol balining o'sha paytdagi nusxasi (keyin savol o'zgarsa, eski natijalar buzilmaydi)
  primary key (test_id, question_id),
  unique (test_id, position),
  foreign key (test_id, section_id) references public.tests (id, section_id) on delete cascade,
  foreign key (question_id, section_id) references public.questions (id, section_id) on delete restrict
);
create index test_questions_question_idx on public.test_questions (question_id);

create function public.test_questions_before() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.points is null then
    select points into new.points from public.questions where id = new.question_id;
  end if;
  return new;
end $$;
create trigger test_questions_before before insert on public.test_questions
  for each row execute function public.test_questions_before();

create function public.test_questions_recount() returns trigger
language plpgsql set search_path = '' as $$
declare tid uuid := coalesce(new.test_id, old.test_id);
begin
  update public.tests t
     set question_count = c.n, total_points = c.p
    from (select count(*)::int n, coalesce(sum(points), 0) p from public.test_questions where test_id = tid) c
   where t.id = tid;
  return null;
end $$;
create trigger test_questions_recount after insert or update or delete on public.test_questions
  for each row execute function public.test_questions_recount();

create table public.attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  test_id     uuid not null,
  section_id  uuid not null,
  attempt_no  int not null check (attempt_no > 0),
  status      public.attempt_status not null default 'in_progress',
  started_at  timestamptz not null default now(),
  deadline_at timestamptz,   -- vaqt limiti SERVER vaqti bilan: brauzer soatini o'zgartirib aldab bo'lmaydi
  submitted_at timestamptz,
  foreign key (test_id, section_id) references public.tests (id, section_id) on delete restrict,
  unique (user_id, test_id, attempt_no),
  unique (id, user_id),
  unique (id, section_id),
  check ((status = 'in_progress') = (submitted_at is null))
);
-- Bir foydalanuvchi bir testning faqat bitta davom etayotgan urinishiga ega bo'ladi (sahifa yangilanganda davom ettirish uchun).
create unique index attempts_one_active_uq on public.attempts (user_id, test_id) where status = 'in_progress';
create index attempts_user_section_idx on public.attempts (user_id, section_id, started_at desc);
create index attempts_test_idx on public.attempts (test_id);

create table public.answers (
  attempt_id     uuid not null references public.attempts (id) on delete cascade,
  question_id    uuid not null references public.questions (id) on delete restrict,
  response       jsonb check (response is null or octet_length(response::text) <= 20000),
  is_flagged     boolean not null default false,
  grading        public.grading_status not null default 'pending',
  is_correct     boolean,
  points_awarded numeric(6,2) check (points_awarded >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (attempt_id, question_id)
);
create index answers_question_idx on public.answers (question_id);
create trigger answers_touch before update on public.answers for each row execute function public.touch_updated_at();

create table public.results (
  attempt_id           uuid primary key,
  user_id              uuid not null,
  section_id           uuid not null,
  score                numeric(8,2) not null check (score >= 0),
  max_score            numeric(8,2) not null check (max_score >= 0),
  correct_count        int not null default 0,
  wrong_count          int not null default 0,
  unanswered_count     int not null default 0,
  pending_review_count int not null default 0,   -- qo'lda baholanishi kutilayotgan (long answer) javoblar
  pending_points       numeric(8,2) not null default 0, -- shu javoblarning balli: aniqlik hisobiga kirmaydi (aks holda sun'iy pasayadi)
  time_spent_seconds   int not null default 0,
  -- aniqlik = olingan ball / avtomatik baholangan maksimal ball. Hammasi kutilayotgan bo'lsa: NULL (0% emas).
  accuracy_percent     numeric(5,2) generated always as
                         (case when max_score - pending_points > 0 then round(score / (max_score - pending_points) * 100, 2) end) stored,
  created_at           timestamptz not null default now(),
  foreign key (attempt_id, user_id) references public.attempts (id, user_id) on delete cascade,
  foreign key (attempt_id, section_id) references public.attempts (id, section_id) on delete cascade
);
create index results_user_section_idx on public.results (user_id, section_id, created_at desc);
