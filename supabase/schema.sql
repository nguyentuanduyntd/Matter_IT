-- Quốc Lộ IT — Supabase PostgreSQL Schema & Row-Level Security
-- Đã áp dụng qua migration `init_quoc_lo_it_schema` trên project `quoc-lo-it` (lfgkaszxjdwhbhsgxdyb).
-- Chạy tiếp bang-xep-hang.sql.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Người học' check (char_length(btrim(display_name)) between 1 and 40),
  preferred_lang text not null default 'py' check (preferred_lang in ('py', 'js', 'cpp', 'cs', 'java')),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  view_mode text not null default 'road' check (view_mode in ('road', 'bento')),
  last_lesson text not null default '' check (char_length(last_lesson) <= 120),
  show_on_leaderboard boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_key text not null check (char_length(item_key) between 1 and 120),
  completed_at timestamptz not null default now(),
  primary key (user_id, item_key)
);

create table public.user_submissions (
  user_id uuid not null references auth.users (id) on delete cascade,
  slot_key text not null check (char_length(slot_key) between 1 and 140),
  code text not null default '' check (char_length(code) <= 65536),
  updated_at timestamptz not null default now(),
  primary key (user_id, slot_key)
);

create table public.user_graphs (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_key text not null check (char_length(lesson_key) between 1 and 120),
  graph jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_key)
);

create table public.leaderboard_entries (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  preferred_lang text not null default 'py' check (preferred_lang in ('py', 'js', 'cpp', 'cs', 'java')),
  completed_lessons integer not null default 0 check (completed_lessons between 0 and 500),
  completed_items integer not null default 0 check (completed_items between 0 and 2000),
  updated_at timestamptz not null default now()
);

create index leaderboard_rank_idx
  on public.leaderboard_entries (completed_lessons desc, completed_items desc, updated_at asc);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger user_submissions_set_updated_at
  before update on public.user_submissions
  for each row execute function public.set_updated_at();

create trigger user_graphs_set_updated_at
  before update on public.user_graphs
  for each row execute function public.set_updated_at();

create trigger leaderboard_entries_set_updated_at
  before update on public.leaderboard_entries
  for each row execute function public.set_updated_at();

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.user_progress, public.user_submissions, public.user_graphs, public.leaderboard_entries to authenticated;
grant select on public.leaderboard_entries to anon;

alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.user_submissions enable row level security;
alter table public.user_graphs enable row level security;
alter table public.leaderboard_entries enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_progress_select_own" on public.user_progress
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_progress_insert_own" on public.user_progress
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_progress_update_own" on public.user_progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_progress_delete_own" on public.user_progress
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_submissions_select_own" on public.user_submissions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_submissions_insert_own" on public.user_submissions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_submissions_update_own" on public.user_submissions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_submissions_delete_own" on public.user_submissions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_graphs_select_own" on public.user_graphs
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_graphs_insert_own" on public.user_graphs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_graphs_update_own" on public.user_graphs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_graphs_delete_own" on public.user_graphs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "leaderboard_select_public" on public.leaderboard_entries
  for select to anon, authenticated
  using (true);

create policy "leaderboard_insert_own" on public.leaderboard_entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "leaderboard_update_own" on public.leaderboard_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "leaderboard_delete_own" on public.leaderboard_entries
  for delete to authenticated
  using ((select auth.uid()) = user_id);
