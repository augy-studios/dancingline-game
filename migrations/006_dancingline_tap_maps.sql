-- Dancing Line: songs others may use, tap maps, links that let others edit a level, and paths tapped by an admin.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 004 and 005 first.

-- A song its uploader lets others use. It is only listed once an admin has approved it.
alter table public.dancingline_songs add column if not exists title text not null default '';
alter table public.dancingline_songs add column if not exists artist text not null default '';
alter table public.dancingline_songs add column if not exists seconds real;
alter table public.dancingline_songs add column if not exists bpm real;
alter table public.dancingline_songs add column if not exists open boolean not null default false;
alter table public.dancingline_songs add column if not exists approved_at timestamptz;

alter table public.dancingline_songs drop constraint if exists dancingline_songs_names;
alter table public.dancingline_songs add constraint dancingline_songs_names
  check (char_length(title) <= 60 and char_length(artist) <= 60);

create index if not exists dancingline_songs_open on public.dancingline_songs (created_at) where open;

-- Times someone tapped along to a song, in seconds from the start of its file.
-- For a player's song (song_id) or a track of the site (track, its name in the bucket).
create table if not exists public.dancingline_tap_maps (
  id bigserial primary key,
  song_id text references public.dancingline_songs(id) on delete cascade,
  track text check (track ~ '^[a-z0-9][a-z0-9-]{0,59}$'),
  source text not null check (source in ('player', 'admin', 'auto')),
  taps jsonb not null check (jsonb_typeof(taps) = 'array' and jsonb_array_length(taps) between 1 and 3000),
  by_name text not null default '' check (char_length(by_name) <= 20),
  key_hash text,
  created_at timestamptz not null default now(),
  check ((song_id is null) <> (track is null))
);

create index if not exists dancingline_tap_maps_song on public.dancingline_tap_maps (song_id);
create index if not exists dancingline_tap_maps_track on public.dancingline_tap_maps (track);

-- SHA-256 of the secret in a level's edit link, or null when the maker hasn't made one.
-- Whoever has the link can change the level, but not take it down.
alter table public.dancingline_levels add column if not exists edit_hash text;

-- A new path for part of a level, tapped by an admin. The level itself stays as it is
-- until someone builds the change.
create table if not exists public.dancingline_paths (
  id bigserial primary key,
  level text not null check (char_length(level) between 1 and 40),
  from_beat real not null,
  to_beat real not null check (to_beat > from_beat),
  turns jsonb not null check (jsonb_typeof(turns) = 'array' and jsonb_array_length(turns) <= 1200), -- beats of the level
  taps jsonb not null check (jsonb_typeof(taps) = 'array' and jsonb_array_length(taps) <= 1200), -- seconds of the song, as tapped
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'new' check (status in ('new', 'done', 'dropped')),
  by_user text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dancingline_paths_level on public.dancingline_paths (level, status);

-- As before, but songs others may use stay even when no level uses them.
create or replace function public.dancingline_tidy_levels()
returns table (song_id text)
language sql
volatile
set search_path = ''
as $$
  delete from public.dancingline_levels
  where not official and opened_at < now() - interval '90 days';

  select s.id
  from public.dancingline_songs s
  where s.created_at < now() - interval '1 day'
    and not (s.open and s.ready)
    and not exists (select 1 from public.dancingline_levels l where l.song_id = s.id)
  order by s.created_at
  limit 20;
$$;

-- Service role only
alter table public.dancingline_tap_maps enable row level security;
alter table public.dancingline_paths enable row level security;

revoke all on table public.dancingline_tap_maps, public.dancingline_paths from public, anon, authenticated;
revoke all on sequence public.dancingline_tap_maps_id_seq, public.dancingline_paths_id_seq from public, anon, authenticated;
revoke all on function public.dancingline_tidy_levels() from public, anon, authenticated;

grant select, insert, update, delete on table public.dancingline_tap_maps, public.dancingline_paths to service_role;
grant usage, select on sequence public.dancingline_tap_maps_id_seq, public.dancingline_paths_id_seq to service_role;
grant execute on function public.dancingline_tidy_levels() to service_role;
