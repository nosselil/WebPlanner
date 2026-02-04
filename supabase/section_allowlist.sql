-- Run this in Supabase Dashboard: SQL Editor → New query → paste and Run
-- Creates the section allowlist table (only this part; planner_data already exists)
--
-- To add a user to the Test section:
-- INSERT INTO public.section_allowlist (user_id, section) VALUES ('USER_UUID_HERE', 'test');
-- (Get user UUID from Authentication → Users)

create table if not exists public.section_allowlist (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  section text not null,
  created_at timestamptz not null default now(),
  unique (user_id, section)
);

grant select on public.section_allowlist to anon, authenticated;

alter table public.section_allowlist enable row level security;

create policy "Users can read own allowlist"
  on public.section_allowlist for select
  using (auth.uid() = user_id);
