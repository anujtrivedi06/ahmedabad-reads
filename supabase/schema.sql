-- =====================================================================
-- Ahmedabad Reads — phase 3a: accounts, profiles, attendance
--
-- Run this once in the Supabase dashboard: SQL Editor -> New query ->
-- paste -> Run. Safe to re-run; every statement is idempotent.
-- =====================================================================


-- ---------------------------------------------------------------------
-- profiles
--
-- One row per signed-in member, keyed to Supabase's auth.users.
-- Deliberately holds NO email or phone: those stay in auth.users, which
-- is never exposed to the browser. Anything in this table is readable by
-- every signed-in member, so only put things here that are meant to be.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text        not null default '',
  bio           text        not null default '',
  instagram     text,
  is_admin      boolean     not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;


-- ---------------------------------------------------------------------
-- attendance
--
-- Which member came to which Sunday. event_slug matches the slug in
-- src/data/events.json — the events themselves stay in the static site,
-- so there is no second source of truth for them.
--
-- There is no INSERT policy on purpose: members cannot mark themselves
-- present. Rows are added by an admin (dashboard or service role), which
-- is what keeps the "attended at least one session" gate meaningful when
-- book lending is built later.
-- ---------------------------------------------------------------------
create table if not exists public.attendance (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  event_slug   text        not null,
  attended_on  date        not null,
  created_at   timestamptz not null default now(),
  primary key (user_id, event_slug)
);

alter table public.attendance enable row level security;

create index if not exists attendance_user_idx on public.attendance (user_id);


-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
drop policy if exists "profiles are readable by members" on public.profiles;
create policy "profiles are readable by members"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "members can create their own profile" on public.profiles;
create policy "members can create their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "members can update their own profile" on public.profiles;
create policy "members can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "members can read their own attendance" on public.attendance;
create policy "members can read their own attendance"
  on public.attendance for select
  to authenticated
  using (auth.uid() = user_id);


-- ---------------------------------------------------------------------
-- Table grants
--
-- Newer Supabase projects have a "Grant API access to new tables
-- automatically" switch. If it is off, tables created here are invisible to
-- the Data API and every query fails with a permission error. Granting
-- explicitly makes this schema work either way.
--
-- These grants are safe because RLS is enabled above: a GRANT says which
-- OPERATIONS a role may attempt, the policies decide WHICH ROWS it actually
-- gets. Without a matching policy a grant returns nothing.
--
-- Note there is no grant to `anon` (signed-out visitors): member data is
-- readable only once you are signed in.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;

grant select, insert on public.profiles   to authenticated;
grant select          on public.attendance to authenticated;


-- ---------------------------------------------------------------------
-- Column-level grants  <-- IMPORTANT
--
-- RLS decides WHICH ROWS you may touch, never which columns. The update
-- policy above says "your own row", so without this block a member could
-- simply set is_admin = true on themselves and become an administrator.
--
-- Granting UPDATE on only the three safe columns closes that hole.
-- ---------------------------------------------------------------------
revoke update on public.profiles from authenticated;
grant  update (display_name, bio, instagram) on public.profiles to authenticated;


-- ---------------------------------------------------------------------
-- Auto-create a profile when someone signs up.
--
-- security definer so it can write to public.profiles during signup,
-- before the new user has any privileges of their own. search_path is
-- pinned to empty to stop search-path hijacking of a definer function.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, 'member'), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- Keep updated_at honest.
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();


-- ---------------------------------------------------------------------
-- Make yourself an admin AFTER your first sign-in, by running:
--
--   update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'you@example.com');
--
-- (This has to be run here in the SQL editor — by design, the app cannot
-- grant admin to anyone.)
-- ---------------------------------------------------------------------
