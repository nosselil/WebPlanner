-- Analytics: track visits and section usage. Run in Supabase → SQL Editor.
-- Replace ADMIN_UUID below with your admin user UUID (Authentication → Users) if different.

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  wallet_or_id text,
  event_type text not null,
  section text,
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_events_created_at on public.analytics_events(created_at desc);
create index if not exists idx_analytics_events_user_id on public.analytics_events(user_id);

grant insert, select on public.analytics_events to authenticated;

alter table public.analytics_events enable row level security;

-- Users can insert their own events only
create policy "Users can insert own analytics"
  on public.analytics_events for insert
  with check (auth.uid() = user_id);

-- Admin can read all (replace '2deac368-7fdc-46bd-aee4-229481564d45' with your admin UUID if needed)
create policy "Admin can read all analytics"
  on public.analytics_events for select
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');
