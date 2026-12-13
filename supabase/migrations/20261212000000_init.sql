-- Cornice & Query: initial schema.
-- Security model:
--   * Row Level Security is on for every table in the public schema.
--   * Browsers use the public (anon) key, so every rule a visitor or member must obey lives here.
--   * The service role key is used only by server code for writes that need rate limiting first
--     (enquiries) and for signed storage uploads. It never reaches the browser.
--   * Admin rights come only from profiles.role = 'admin', which no API caller can set.
--     Promote an account with the SQL in docs/SECURITY.md, from the Supabase SQL editor.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null default '',
  display_name  text not null default '' check (char_length(display_name) <= 80),
  referral_code text not null unique check (referral_code ~ '^CQ-[A-HJ-NP-Z2-9]{6}$'),
  referred_by   uuid references public.profiles (id) on delete set null,
  points        integer not null default 0 check (points >= 0),
  role          text not null default 'user' check (role in ('user', 'admin')),
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz,
  constraint no_self_referral check (referred_by is distinct from id)
);
create index profiles_referred_by_idx on public.profiles (referred_by);

-- Helper used by policies. SECURITY DEFINER so it can read profiles without recursing through RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function private.new_referral_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  b bytea;
begin
  loop
    b := extensions.gen_random_bytes(6);
    code := 'CQ-';
    for i in 0..5 loop
      code := code || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where referral_code = code);
  end loop;
  return code;
end;
$$;

-- Creates the profile when an account is created. The referral code a visitor arrived with is
-- passed as user metadata; it is only used to look up an existing member, never trusted as an id.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ref_code text := upper(coalesce(new.raw_user_meta_data ->> 'ref_code', ''));
  referrer uuid;
  name text := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80);
begin
  if ref_code ~ '^CQ-[A-HJ-NP-Z2-9]{6}$' then
    select id into referrer from public.profiles where referral_code = ref_code;
  end if;
  insert into public.profiles (id, email, display_name, referral_code, referred_by)
  values (new.id, coalesce(new.email, ''), name, private.new_referral_code(), referrer);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep the email copy in step when a member changes it through Supabase Auth.
create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

alter table public.profiles enable row level security;

create policy "members read their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "admins read all profiles" on public.profiles
  for select to authenticated using ((select public.is_admin()));
create policy "members update their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Column privileges: members may change only their display name. Role, points, referral code and
-- referrer can only be changed by the SECURITY DEFINER functions below or from the SQL editor.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create or replace function public.touch_last_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set last_seen_at = now()
  where id = (select auth.uid())
    and (last_seen_at is null or last_seen_at < now() - interval '5 minutes');
$$;
revoke all on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;

-- ---------------------------------------------------------------- builds
create table public.builds (
  id             uuid primary key default gen_random_uuid(),
  number         integer not null unique check (number between 1 and 9999),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title          text not null check (char_length(title) between 1 and 120),
  category       text not null check (char_length(category) between 1 and 40),
  summary        text not null default '' check (char_length(summary) <= 400),
  stack          text[] not null default '{}' check (cardinality(stack) <= 12),
  highlights     text[] not null default '{}' check (cardinality(highlights) <= 6),
  thumb_url      text check (thumb_url ~ '^(https://\S+|/[^/\s]\S*)$'),
  poster_url     text check (poster_url ~ '^(https://\S+|/[^/\s]\S*)$'),
  preview_url    text check (preview_url ~ '^(https://\S+|/[^/\s]\S*)$'),
  thumb_focus    text not null default '50% 50%' check (thumb_focus ~ '^\d{1,3}% \d{1,3}%$'),
  reel_url       text check (reel_url ~ '^https://\S+$'),
  explore_url    text check (explore_url ~ '^(https://\S+|/[^/\s]\S*)$'),
  code_url       text check (code_url ~ '^(https://\S+|/[^/\s]\S*)$'),
  demo_url       text check (demo_url ~ '^(https://\S+|/[^/\s]\S*)$'),
  published      boolean not null default false,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index builds_published_idx on public.builds (published, sort_order desc, number desc);

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger builds_touch before update on public.builds
  for each row execute function private.touch_updated_at();

alter table public.builds enable row level security;
create policy "anyone reads published builds" on public.builds
  for select to anon, authenticated using (published);
create policy "admins read all builds" on public.builds
  for select to authenticated using ((select public.is_admin()));
create policy "admins add builds" on public.builds
  for insert to authenticated with check ((select public.is_admin()));
create policy "admins edit builds" on public.builds
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete builds" on public.builds
  for delete to authenticated using ((select public.is_admin()));

revoke all on public.builds from anon, authenticated;
grant select on public.builds to anon, authenticated;
grant insert, update, delete on public.builds to authenticated;

-- ---------------------------------------------------------------- enquiries
create table public.enquiries (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  name          text not null check (char_length(name) between 1 and 80),
  email         text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone         text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,24}$'),
  project_type  text not null check (project_type in ('website', 'landing-page', 'portfolio', 'web-app', 'animation', 'call-automation', 'other')),
  message       text not null check (char_length(message) between 1 and 2000),
  user_id       uuid references public.profiles (id) on delete set null,
  referrer_id   uuid references public.profiles (id) on delete set null,
  status        text not null default 'new' check (status in ('new', 'contacted', 'won', 'closed')),
  admin_note    text not null default '' check (char_length(admin_note) <= 1000)
);
create index enquiries_created_idx on public.enquiries (created_at desc);
create index enquiries_referrer_idx on public.enquiries (referrer_id);
create index enquiries_user_idx on public.enquiries (user_id);

alter table public.enquiries enable row level security;
create policy "members read their own enquiries" on public.enquiries
  for select to authenticated using (user_id = (select auth.uid()));
create policy "admins read enquiries" on public.enquiries
  for select to authenticated using ((select public.is_admin()));
create policy "admins update enquiries" on public.enquiries
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- No insert grant for browsers: enquiries are written by the server after validation and rate limiting.
revoke all on public.enquiries from anon, authenticated;
grant select on public.enquiries to authenticated;
grant update (status, admin_note) on public.enquiries to authenticated;

-- ---------------------------------------------------------------- points requests
-- One request is raised when someone who came through a member's referral contacts CQ.
-- Points are added only when an admin approves it.
create table public.points_requests (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  referrer_id  uuid not null references public.profiles (id) on delete cascade,
  enquiry_id   uuid not null unique references public.enquiries (id) on delete cascade,
  points       integer not null default 50 check (points between 1 and 10000),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_at   timestamptz,
  decided_by   uuid references public.profiles (id) on delete set null,
  note         text not null default '' check (char_length(note) <= 500)
);
create index points_requests_status_idx on public.points_requests (status, created_at desc);
create index points_requests_referrer_idx on public.points_requests (referrer_id);

alter table public.points_requests enable row level security;
create policy "members read requests for their referrals" on public.points_requests
  for select to authenticated using (referrer_id = (select auth.uid()));
create policy "admins read points requests" on public.points_requests
  for select to authenticated using ((select public.is_admin()));

revoke all on public.points_requests from anon, authenticated;
grant select on public.points_requests to authenticated;

-- Raise a points request for a referred enquiry, skipping self-referrals and repeat contacts
-- from the same email for the same member.
create or replace function private.raise_points_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ref_email text;
begin
  if new.referrer_id is null then
    return new;
  end if;
  if new.user_id is not distinct from new.referrer_id then
    return new;
  end if;
  select lower(email) into ref_email from public.profiles where id = new.referrer_id;
  if ref_email = lower(new.email) then
    return new;
  end if;
  if exists (
    select 1 from public.points_requests pr
    join public.enquiries e on e.id = pr.enquiry_id
    where pr.referrer_id = new.referrer_id and lower(e.email) = lower(new.email)
  ) then
    return new;
  end if;
  insert into public.points_requests (referrer_id, enquiry_id) values (new.referrer_id, new.id);
  return new;
end;
$$;
create trigger enquiries_raise_points after insert on public.enquiries
  for each row execute function private.raise_points_request();

-- ---------------------------------------------------------------- audit log
create table public.audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null check (char_length(action) <= 60),
  target     text not null default '' check (char_length(target) <= 200),
  details    jsonb not null default '{}'::jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);

alter table public.audit_log enable row level security;
create policy "admins read the audit log" on public.audit_log
  for select to authenticated using ((select public.is_admin()));
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

create or replace function public.log_admin_action(p_action text, p_target text, p_details jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.audit_log (actor_id, action, target, details)
  values ((select auth.uid()), left(p_action, 60), left(coalesce(p_target, ''), 200), coalesce(p_details, '{}'::jsonb));
end;
$$;
revoke all on function public.log_admin_action(text, text, jsonb) from public, anon;
grant execute on function public.log_admin_action(text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------- approving points
create or replace function public.decide_points_request(p_id uuid, p_approve boolean, p_points integer, p_note text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.points_requests;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_approve and (p_points is null or p_points < 1 or p_points > 10000) then
    raise exception 'points must be between 1 and 10000' using errcode = '22023';
  end if;

  select * into req from public.points_requests where id = p_id for update;
  if not found then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  if req.status <> 'pending' then
    raise exception 'request already decided' using errcode = '55000';
  end if;

  update public.points_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         points = case when p_approve then p_points else points end,
         decided_at = now(),
         decided_by = (select auth.uid()),
         note = left(coalesce(p_note, ''), 500)
   where id = p_id;

  if p_approve then
    update public.profiles set points = points + p_points where id = req.referrer_id;
  end if;

  insert into public.audit_log (actor_id, action, target, details)
  values ((select auth.uid()),
          case when p_approve then 'points.approve' else 'points.reject' end,
          p_id::text,
          jsonb_build_object('referrer', req.referrer_id, 'points', case when p_approve then p_points else 0 end));
end;
$$;
revoke all on function public.decide_points_request(uuid, boolean, integer, text) from public, anon;
grant execute on function public.decide_points_request(uuid, boolean, integer, text) to authenticated;

-- ---------------------------------------------------------------- referral overview
-- security_invoker: the view runs with the caller's rights, so only admins see other members.
create view public.referral_overview
with (security_invoker = true) as
select
  p.id,
  p.display_name,
  p.email,
  p.referral_code,
  p.points,
  p.created_at,
  (select count(*) from public.profiles r where r.referred_by = p.id) as signups,
  (select count(*) from public.enquiries e where e.referrer_id = p.id) as enquiries,
  (select count(*) from public.points_requests pr where pr.referrer_id = p.id and pr.status = 'approved') as approved,
  (select count(*) from public.points_requests pr where pr.referrer_id = p.id and pr.status = 'pending') as pending
from public.profiles p;
revoke all on public.referral_overview from anon, authenticated;
grant select on public.referral_overview to authenticated;

-- Members see counts for their own referrals without seeing who signed up.
create or replace function public.my_referral_stats()
returns table (signups bigint, enquiries bigint, approved bigint, pending bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.profiles r where r.referred_by = (select auth.uid())),
    (select count(*) from public.enquiries e where e.referrer_id = (select auth.uid())),
    (select count(*) from public.points_requests pr where pr.referrer_id = (select auth.uid()) and pr.status = 'approved'),
    (select count(*) from public.points_requests pr where pr.referrer_id = (select auth.uid()) and pr.status = 'pending');
$$;
revoke all on function public.my_referral_stats() from public, anon;
grant execute on function public.my_referral_stats() to authenticated;

-- ---------------------------------------------------------------- rate limiting
-- Fixed-window counters, kept in the private schema, callable only by the server (service role).
create table private.rate_limits (
  bucket        text not null,
  window_start  timestamptz not null,
  hits          integer not null default 0,
  primary key (bucket, window_start)
);

create or replace function public.rate_limit_hit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into private.rate_limits (bucket, window_start, hits)
  values (left(p_bucket, 200), w, 1)
  on conflict (bucket, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into n;
  -- Opportunistic cleanup of old windows.
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '2 days';
  end if;
  return n <= p_limit;
end;
$$;
revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------- storage
-- Public read buckets for build media and code downloads. Uploads happen through signed upload
-- URLs that the server creates only for admins; size and file types are enforced here too.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', true, 52428800, array['image/webp', 'image/jpeg', 'image/png', 'video/mp4']),
  ('code', 'code', true, 52428800, array['application/zip', 'application/x-zip-compressed'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "admins manage build media" on storage.objects
  for all to authenticated
  using (bucket_id in ('media', 'code') and (select public.is_admin()))
  with check (bucket_id in ('media', 'code') and (select public.is_admin()));
