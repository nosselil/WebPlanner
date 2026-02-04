-- Run in Supabase → SQL Editor (admin features)
-- Requires section_allowlist table to exist.
--
-- After running: if you get "table not in schema cache", go to Project Settings → General → Restart project.

-- Which sections are locked (require allowlist). Missing section = unlocked.
create table if not exists public.section_lock_state (
  section text primary key,
  locked boolean not null default true
);

grant select on public.section_lock_state to anon, authenticated;
grant insert, update, delete on public.section_lock_state to authenticated;
alter table public.section_lock_state enable row level security;

create policy "Anyone can read lock state"
  on public.section_lock_state for select
  using (true);

-- Admin can insert/update/delete (split policies for reliability)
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

-- Allow authenticated to insert, update, delete (RLS restricts to admin only)
grant insert, update, delete on public.section_allowlist to authenticated;

-- Admin can insert into section_allowlist (add users)
create policy "Admin can add to allowlist"
  on public.section_allowlist for insert
  with check (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

-- Admin can read all allowlist rows (to list them)
create policy "Admin can read all allowlist"
  on public.section_allowlist for select
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

-- Admin can update allowlist (for upsert when adding duplicates)
create policy "Admin can update allowlist"
  on public.section_allowlist for update
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45')
  with check (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

-- Admin can delete from allowlist (remove users)
create policy "Admin can remove from allowlist"
  on public.section_allowlist for delete
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

-- Force PostgREST to reload schema cache (fixes "table not in schema cache")
notify pgrst, 'reload schema';
