-- Run in Supabase → SQL Editor to fix "new row violates row-level security policy"
--
-- IMPORTANT: Replace '2deac368-7fdc-46bd-aee4-229481564d45' with YOUR admin UUID.
-- Get it from: Admin dashboard → hover the ID in the header, or
-- Supabase → Authentication → Users → click your admin → copy "User UID"
-- Also set VITE_ADMIN_UID in .env (and Netlify env vars) to the same UUID.

drop policy if exists "Admin can add to allowlist" on public.section_allowlist;
drop policy if exists "Admin can read all allowlist" on public.section_allowlist;
drop policy if exists "Admin can update allowlist" on public.section_allowlist;
drop policy if exists "Admin can remove from allowlist" on public.section_allowlist;

create policy "Admin can add to allowlist"
  on public.section_allowlist for insert
  with check (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

create policy "Admin can read all allowlist"
  on public.section_allowlist for select
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

create policy "Admin can update allowlist"
  on public.section_allowlist for update
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45')
  with check (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

create policy "Admin can remove from allowlist"
  on public.section_allowlist for delete
  using (auth.uid() = '2deac368-7fdc-46bd-aee4-229481564d45');

grant insert, update, delete on public.section_allowlist to authenticated;
notify pgrst, 'reload schema';
