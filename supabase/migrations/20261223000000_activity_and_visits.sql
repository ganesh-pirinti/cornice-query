-- Cornice & Query: a client-activity feed and visitor counts for the admin dashboard.
-- Security model matches the rest of the schema:
--   * RLS on; only admins can read (public.is_admin()).
--   * Writes happen only from server code — the service role (enquiries-style) or a
--     SECURITY DEFINER function — never directly from the browser.

-- ---------------------------------------------------------------- client activity
-- One row per meaningful thing a signed-in visitor does: an AI question or a project start.
create table public.activity (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  user_id  uuid references public.profiles (id) on delete set null,
  kind     text not null check (kind in ('ai_question', 'project')),
  detail   text not null default '' check (char_length(detail) <= 2000),
  ref_id   uuid
);
create index activity_at_idx on public.activity (at desc);
create index activity_user_idx on public.activity (user_id);

alter table public.activity enable row level security;
create policy "admins read activity" on public.activity
  for select to authenticated using ((select public.is_admin()));

revoke all on public.activity from anon, authenticated;
grant select on public.activity to authenticated;        -- RLS still restricts reads to admins
grant select, insert on public.activity to service_role;

-- ---------------------------------------------------------------- daily visit counts
-- A running count of visits per calendar day (UTC). Kept as an aggregate, not one row per hit.
create table public.visit_days (
  day   date primary key,
  count integer not null default 0 check (count >= 0)
);

alter table public.visit_days enable row level security;
create policy "admins read visits" on public.visit_days
  for select to authenticated using ((select public.is_admin()));

revoke all on public.visit_days from anon, authenticated;
grant select on public.visit_days to authenticated;       -- RLS still restricts reads to admins
grant select, insert, update on public.visit_days to service_role;

-- Count one visit for today. SECURITY DEFINER so the server can call it without table-level writes.
create or replace function public.record_visit()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.visit_days (day, count)
  values ((now() at time zone 'utc')::date, 1)
  on conflict (day) do update set count = public.visit_days.count + 1;
end;
$$;
revoke all on function public.record_visit() from public, anon, authenticated;
grant execute on function public.record_visit() to service_role;
