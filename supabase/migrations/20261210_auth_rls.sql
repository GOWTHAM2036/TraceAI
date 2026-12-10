-- Non-destructive migration: add user ownership & Row Level Security policies
-- Preserves all existing data.

alter table public.reports
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists idx_reports_user_id on public.reports (user_id);

alter table public.investigations
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.ownership_claims
  add column if not exists user_id uuid references auth.users(id) on delete set null;

-- Reports RLS
drop policy if exists "Authenticated users can view reports" on public.reports;
create policy "Authenticated users can view reports"
  on public.reports
  for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can create own reports" on public.reports;
create policy "Authenticated users can create own reports"
  on public.reports
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own reports" on public.reports;
create policy "Users can update own reports"
  on public.reports
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own reports" on public.reports;
create policy "Users can delete own reports"
  on public.reports
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Potential Matches RLS
drop policy if exists "Authenticated users can view potential matches" on public.potential_matches;
create policy "Authenticated users can view potential matches"
  on public.potential_matches
  for select
  to authenticated
  using (true);

-- Investigations RLS
drop policy if exists "Authenticated users can view investigations" on public.investigations;
create policy "Authenticated users can view investigations"
  on public.investigations
  for select
  to authenticated
  using (auth.uid() = user_id or user_id is null);

drop policy if exists "Authenticated users can create investigations" on public.investigations;
create policy "Authenticated users can create investigations"
  on public.investigations
  for insert
  to authenticated
  with check (auth.uid() = user_id or user_id is null);

-- Ownership Claims RLS
drop policy if exists "Authenticated users can view own claims" on public.ownership_claims;
create policy "Authenticated users can view own claims"
  on public.ownership_claims
  for select
  to authenticated
  using (auth.uid() = user_id or user_id is null);

drop policy if exists "Authenticated users can create own claims" on public.ownership_claims;
create policy "Authenticated users can create own claims"
  on public.ownership_claims
  for insert
  to authenticated
  with check (auth.uid() = user_id or user_id is null);
