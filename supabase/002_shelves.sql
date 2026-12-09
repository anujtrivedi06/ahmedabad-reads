-- =====================================================================
-- Ahmedabad Reads — phase 3b: reading shelves
--
-- Run AFTER schema.sql, the same way: SQL Editor -> New query -> Run.
-- Idempotent, so re-running is safe.
-- =====================================================================


-- ---------------------------------------------------------------------
-- books — the shared catalogue
--
-- One row per TITLE, keyed by its Open Library work id (e.g. "OL27448W").
-- Using their id as the primary key is what stops the catalogue rotting
-- into "Atomic Habits", "atomic habits" and "Atomic Habits by James
-- Clear" as three separate books: everyone who adds that title converges
-- on the same row, so reviews and shelf counts aggregate properly.
--
-- Shared and append-only: any member may add a book, nobody may edit or
-- delete one, since a title on your shelf may also be on twenty others.
-- ---------------------------------------------------------------------
create table if not exists public.books (
  id               text primary key,
  title            text not null,
  author           text not null default '',
  cover_url        text,
  first_published  int,
  created_at       timestamptz not null default now()
);

alter table public.books enable row level security;


-- ---------------------------------------------------------------------
-- shelf_items — which member has which book, and in what state
--
-- The composite primary key means a member can hold a given title once,
-- so "add" is an upsert and moving between shelves is an update.
-- ---------------------------------------------------------------------
create table if not exists public.shelf_items (
  user_id      uuid not null references auth.users (id) on delete cascade,
  book_id      text not null references public.books (id) on delete cascade,
  status       text not null default 'want'
                 check (status in ('want', 'reading', 'read', 'abandoned')),
  rating       int check (rating between 1 and 5),
  started_on   date,
  finished_on  date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, book_id)
);

alter table public.shelf_items enable row level security;

create index if not exists shelf_items_user_idx on public.shelf_items (user_id, status);
create index if not exists shelf_items_book_idx on public.shelf_items (book_id);


-- ---------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------

-- books: every member can read the catalogue and add to it.
drop policy if exists "books readable by members" on public.books;
create policy "books readable by members"
  on public.books for select to authenticated using (true);

drop policy if exists "members can add books" on public.books;
create policy "members can add books"
  on public.books for insert to authenticated with check (true);
-- deliberately no update/delete policy: the catalogue is append-only.

-- shelf_items: strictly your own rows, all four operations.
drop policy if exists "read own shelf" on public.shelf_items;
create policy "read own shelf"
  on public.shelf_items for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "add to own shelf" on public.shelf_items;
create policy "add to own shelf"
  on public.shelf_items for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "update own shelf" on public.shelf_items;
create policy "update own shelf"
  on public.shelf_items for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "remove from own shelf" on public.shelf_items;
create policy "remove from own shelf"
  on public.shelf_items for delete to authenticated
  using (auth.uid() = user_id);


-- ---------------------------------------------------------------------
-- Grants (see schema.sql for why these are spelled out explicitly)
-- ---------------------------------------------------------------------
grant select, insert                 on public.books       to authenticated;
grant select, insert, update, delete on public.shelf_items to authenticated;


-- ---------------------------------------------------------------------
-- Keep updated_at honest (function defined in schema.sql).
-- ---------------------------------------------------------------------
drop trigger if exists shelf_items_touch_updated_at on public.shelf_items;
create trigger shelf_items_touch_updated_at
  before update on public.shelf_items
  for each row execute function public.touch_updated_at();
