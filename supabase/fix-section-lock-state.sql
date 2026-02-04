-- Run this in Supabase → SQL Editor if you get "table not in schema cache"
-- Creates section_lock_state and refreshes the schema cache.

create table if not exists public.section_lock_state (
  section text primary key,
  locked boolean not null default true
);

grant select on public.section_lock_state to anon, authenticated;
grant insert, update, delete on public.section_lock_state to authenticated;

alter table public.section_lock_state enable row level security;

drop policy if exists "Anyone can read lock state" on public.section_lock_state;
create policy "Anyone can read lock state"
  on public.section_lock_state for select using (true);

drop policy if exists "Admin can manage lock state" on public.section_lock_state;
drop policy if exists "Admin can insert lock state" on public.section_lock_state;
drop policy if exists "Admin can update lock state" on public.section_lock_state;
drop policy if exists "Admin can delete lock state" on public.section_lock_state;

create policy "Admin can insert lock state"
  on public.section_lock_state for insert
  with check (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

create policy "Admin can update lock state"
  on public.section_lock_state for update
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45')
  with check (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

create policy "Admin can delete lock state"
  on public.section_lock_state for delete
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

-- Refresh schema cache (required after creating tables)
notify pgrst, 'reload schema';
