create extension if not exists pgcrypto;

create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  background_color text not null default '#F6F1E8',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.board_items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  kind text not null check (kind in ('stroke', 'sticky', 'shape')),
  payload jsonb not null default '{}'::jsonb,
  client_id text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists board_items_board_id_created_at_idx
  on public.board_items (board_id, created_at);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists touch_boards_updated_at on public.boards;
create trigger touch_boards_updated_at
before update on public.boards
for each row execute function public.touch_updated_at();

drop trigger if exists touch_board_items_updated_at on public.board_items;
create trigger touch_board_items_updated_at
before update on public.board_items
for each row execute function public.touch_updated_at();

alter table public.boards enable row level security;
alter table public.board_items enable row level security;

drop policy if exists "Public read boards" on public.boards;
drop policy if exists "Public write boards" on public.boards;
drop policy if exists "Public read board_items" on public.board_items;
drop policy if exists "Public write board_items" on public.board_items;

create policy "Public read boards"
on public.boards
for select
to anon, authenticated
using (true);

create policy "Public write boards"
on public.boards
for insert
to anon, authenticated
with check (true);

create policy "Public update boards"
on public.boards
for update
to anon, authenticated
using (true)
with check (true);

create policy "Public delete boards"
on public.boards
for delete
to anon, authenticated
using (true);

create policy "Public read board_items"
on public.board_items
for select
to anon, authenticated
using (true);

create policy "Public write board_items"
on public.board_items
for insert
to anon, authenticated
with check (true);

create policy "Public update board_items"
on public.board_items
for update
to anon, authenticated
using (true)
with check (true);

create policy "Public delete board_items"
on public.board_items
for delete
to anon, authenticated
using (true);

alter publication supabase_realtime add table public.boards;
alter publication supabase_realtime add table public.board_items;
