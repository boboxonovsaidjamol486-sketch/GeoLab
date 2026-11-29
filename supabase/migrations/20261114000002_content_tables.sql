-- Phase 4 / 2: ta'lim kontenti (fanlar, sinflar, bo'limlar, mavzular).
-- Kontentni faqat loyiha egasi (service_role / migratsiya) o'zgartiradi; foydalanuvchilar faqat o'qiydi.

create table public.subjects (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title      text not null,
  created_at timestamptz not null default now()
);

create table public.grades (
  id         uuid primary key default gen_random_uuid(),
  number     smallint not null unique check (number between 1 and 12),
  title      text not null,
  created_at timestamptz not null default now()
);

-- "Bo'lim" = mustaqil ta'lim yo'nalishi. grade_id bo'sh bo'lishi mumkin (Milliy sertifikat sinfga bog'liq emas).
-- 11-sinf qo'shish: grades ga 1 qator + sections ga 1 qator.
create table public.sections (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title      text not null,
  short_title text not null,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  grade_id   uuid references public.grades (id) on delete restrict,
  sort_order int not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.topics (
  id         uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  slug       text not null check (slug ~ '^[a-z0-9-]+$'),
  title      text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (section_id, slug),
  unique (id, section_id)   -- savol mavzusi o'sha bo'limga tegishli ekanini kompozit FK bilan kafolatlash uchun
);
create index topics_section_idx on public.topics (section_id, sort_order);

-- Ma'lumotnoma ma'lumotlari (ilovadagi src/config/sections.js bilan slug'lar bir xil). Qayta ishga tushirsa ham xavfsiz.
insert into public.subjects (slug, title) values ('geography', 'Geografiya') on conflict (slug) do nothing;
insert into public.grades (number, title) values (8, '8-sinf'), (9, '9-sinf'), (10, '10-sinf') on conflict (number) do nothing;
insert into public.sections (slug, title, short_title, subject_id, grade_id, sort_order)
select v.slug, v.title, v.short_title, s.id, g.id, v.sort_order
from (values
  ('grade-8',  '8-sinf geografiya',  '8-sinf',            8,    1),
  ('grade-9',  '9-sinf geografiya',  '9-sinf',            9,    2),
  ('grade-10', '10-sinf geografiya', '10-sinf',           10,   3),
  ('national', 'Milliy sertifikat',  'Milliy sertifikat', null, 4)
) as v(slug, title, short_title, grade_no, sort_order)
join public.subjects s on s.slug = 'geography'
left join public.grades g on g.number = v.grade_no
on conflict (slug) do nothing;
