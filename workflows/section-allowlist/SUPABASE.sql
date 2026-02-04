-- Run in Supabase → SQL Editor (only if section_allowlist table missing)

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
