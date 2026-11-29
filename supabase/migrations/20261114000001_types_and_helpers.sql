-- Phase 4 / 1: ENUM turlari va umumiy yordamchi funksiya.
-- ENUM sabab: noto'g'ri qiymat (masalan savol turi "singel") bazaga umuman kira olmaydi.

create type public.question_type as enum (
  'single_choice', 'multiple_choice', 'short_answer', 'numerical',
  'long_answer', 'image', 'matching', 'true_false'
);
create type public.difficulty_level as enum ('easy', 'medium', 'hard');
create type public.test_kind as enum ('practice', 'mixed', 'timed_exam', 'daily_challenge');
create type public.attempt_status as enum ('in_progress', 'submitted', 'expired');
-- pending: hali baholanmagan | auto_graded: avtomatik | pending_review: qo'lda baholanishi kutilmoqda | reviewed: qo'lda baholangan
create type public.grading_status as enum ('pending', 'auto_graded', 'pending_review', 'reviewed');

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
