-- Dancing Line: open accounts, levels and songs that belong to an account, and changes sent through an edit link.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 003 to 006 first.

-- New accounts work at once. Admins are still made by hand.
alter table public.dancingline_users alter column is_approved set default true;
-- is_approved false now means blocked, so ones still waiting are let in. Only they never signed in.
update public.dancingline_users set is_approved = true where not is_approved and last_login_at is null;

-- Who a level or song belongs to. Empty for ones shared before accounts, which go by key_hash.
alter table public.dancingline_songs add column if not exists owner_id uuid references public.dancingline_users(id) on delete set null;
alter table public.dancingline_levels add column if not exists owner_id uuid references public.dancingline_users(id) on delete set null;
alter table public.dancingline_songs alter column key_hash drop not null;
alter table public.dancingline_levels alter column key_hash drop not null;

create index if not exists dancingline_songs_owner on public.dancingline_songs (owner_id);
create index if not exists dancingline_levels_owner on public.dancingline_levels (owner_id);

-- A whole changed level, sent through the edit link (dancingline_levels.edit_hash). It waits until
-- the maker accepts or declines it.
create table if not exists public.dancingline_edits (
  id bigserial primary key,
  level_id text not null references public.dancingline_levels(id) on delete cascade,
  user_id uuid not null references public.dancingline_users(id) on delete cascade,
  data jsonb not null check (octet_length(data::text) <= 225280),
  song_id text references public.dancingline_songs(id) on delete cascade, -- empty for a built-in song
  base_version int not null, -- the version it was made from
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'waiting' check (status in ('waiting', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

-- One waiting change for each person and level: sending again replaces it.
create unique index if not exists dancingline_edits_waiting on public.dancingline_edits (level_id, user_id) where status = 'waiting';
create index if not exists dancingline_edits_level on public.dancingline_edits (level_id, status);
create index if not exists dancingline_edits_user on public.dancingline_edits (user_id);
create index if not exists dancingline_edits_song on public.dancingline_edits (song_id);

-- As before, but songs that a waiting change plays stay. Closed changes go after 30 days.
create or replace function public.dancingline_tidy_levels()
returns table (song_id text)
language sql
volatile
set search_path = ''
as $$
  delete from public.dancingline_levels
  where not official and opened_at < now() - interval '90 days';

  delete from public.dancingline_edits
  where status <> 'waiting' and closed_at < now() - interval '30 days';

  select s.id
  from public.dancingline_songs s
  where s.created_at < now() - interval '1 day'
    and not (s.open and s.ready)
    and not exists (select 1 from public.dancingline_levels l where l.song_id = s.id)
    and not exists (select 1 from public.dancingline_edits e where e.song_id = s.id and e.status = 'waiting')
  order by s.created_at
  limit 20;
$$;

-- Service role only
alter table public.dancingline_edits enable row level security;
revoke all on table public.dancingline_edits from public, anon, authenticated;
revoke all on sequence public.dancingline_edits_id_seq from public, anon, authenticated;
revoke all on function public.dancingline_tidy_levels() from public, anon, authenticated;
grant select, insert, update, delete on table public.dancingline_edits to service_role;
grant usage, select on sequence public.dancingline_edits_id_seq to service_role;
grant execute on function public.dancingline_tidy_levels() to service_role;
