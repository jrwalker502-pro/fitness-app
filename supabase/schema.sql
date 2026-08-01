-- Fitness app — Supabase schema (Phase 1, 2026-07-14)
--
-- DESIGN NOTE (pragmatic deviation from PLAN.md §4): every user table is
-- (user_id, id, payload jsonb, updated_at). The app is single-user and does
-- all filtering client-side, so mirroring the local store 1:1 as JSONB makes
-- the sync engine ~10x simpler and removes a whole class of mapping bugs.
-- If Phase 5 Edge Functions later need shaped columns, migrate then
-- (jsonb operators cover the interim).
--
-- Run this ONCE in: Supabase dashboard → SQL Editor → New query → paste → Run.

-- ===== tables =====
create table public.plans (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.routines (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.workout_logs (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.water_logs (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.supplements (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.supplement_logs (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.foods (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.food_logs (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- single settings row per user (id = 'settings'), e.g. { "waterGoalMl": 2500 }
create table public.settings (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Phase 4: one row per day of Health-Connect metrics (id = 'YYYY-MM-DD')
create table public.health_days (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ===== row-level security: each user sees only their own rows =====
do $$
declare t text;
begin
  foreach t in array array[
    'plans','routines','workout_logs','water_logs',
    'supplements','supplement_logs','foods','food_logs','settings','health_days'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy own_rows on public.%I for all to authenticated
       using (user_id = (select auth.uid()))
       with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
