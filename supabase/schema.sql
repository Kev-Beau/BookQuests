-- Bookquests cloud schema.
-- Run once in the Supabase SQL editor.

-- The shareable identity of a reader. Publicly readable; owned writes.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  gender text,
  class_id text,
  lean text,
  xp integer not null default 0,
  favorites jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Incremental migration: gender field for profiles.
alter table public.profiles add column if not exists gender text;

-- The full local-first working state (player, log, stack, reading,
-- sessions, quests, books cache), one row per reader. Private.
create table if not exists public.app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.app_state enable row level security;

create policy "profiles are publicly readable"
  on public.profiles for select using (true);
create policy "readers create their own profile"
  on public.profiles for insert with check (auth.uid() = id);
create policy "readers update their own profile"
  on public.profiles for update using (auth.uid() = id);

create policy "readers read their own state"
  on public.app_state for select using (auth.uid() = user_id);
create policy "readers create their own state"
  on public.app_state for insert with check (auth.uid() = user_id);
create policy "readers update their own state"
  on public.app_state for update using (auth.uid() = user_id);
