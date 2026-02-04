-- Run this in Supabase Dashboard: SQL Editor → New query → paste and Run
-- Creates a table to store planner data per user (for sync across devices)
--
-- Steps:
-- 1. Go to https://supabase.com/dashboard and open your project
-- 2. Click "SQL Editor" in the left sidebar
-- 3. Click "New query"
-- 4. Paste this entire file and click "Run" (or Cmd/Ctrl+Enter)
-- 5. You should see "Success. No rows returned"
-- 6. If you still get "table not in schema cache": In the left sidebar click the gear icon
--    (Project Settings). Open the "General" tab. Scroll to "Restart project" and click it.
--    (Or use Dashboard → your project → Settings → General → Restart.)

create table if not exists public.planner_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- Expose table to Supabase API (required for schema cache / PostgREST). RLS still restricts rows.
grant select, insert, update on public.planner_data to anon, authenticated;

-- Only the signed-in user can read/write their own row
alter table public.planner_data enable row level security;

create policy "Users can read own planner_data"
  on public.planner_data for select
  using (auth.uid() = user_id);

create policy "Users can insert own planner_data"
  on public.planner_data for insert
  with check (auth.uid() = user_id);

create policy "Users can update own planner_data"
  on public.planner_data for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Section allowlist: only users in this table can access restricted sections (e.g. Test)
-- Add users via Supabase Dashboard: SQL Editor or Table Editor
create table if not exists public.section_allowlist (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  section text not null,
  created_at timestamptz not null default now(),
  unique (user_id, section)
);

grant select on public.section_allowlist to anon, authenticated;

alter table public.section_allowlist enable row level security;

-- Users can only read their own allowlist rows (to check "am I allowed?")
create policy "Users can read own allowlist"
  on public.section_allowlist for select
  using (auth.uid() = user_id);

-- To add a user to the Test section allowlist, run in SQL Editor:
-- INSERT INTO public.section_allowlist (user_id, section) VALUES (
--   'USER_UUID_HERE',  -- Get from Authentication → Users, copy the UUID
--   'test'
-- );
-- Example: INSERT INTO public.section_allowlist (user_id, section) VALUES ('a0838065-35a7-4000-8a36-70ca167b983f', 'test');
