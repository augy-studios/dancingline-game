-- Dancing Line shared levels, in the shared uwuapps Supabase project.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 001, 002 and 003 first.
--
-- Levels players made and shared by a link. There are no accounts for this: the maker's device
-- holds a random key and only its SHA-256 is stored. Songs are in the dancingline-audio bucket
-- as made-<song id>.mp3.

create table if not exists public.dancingline_songs (
  id text primary key check (id ~ '^[a-z0-9]{10}$'),
  key_hash text not null,
  bytes int not null check (bytes between 1 and 4000000),
  agreed_at timestamptz not null, -- when the uploader said they may share it
  ready boolean not null default false, -- the file has been checked
  created_at timestamptz not null default now()
);

create table if not exists public.dancingline_levels (
  id text primary key check (id ~ '^[2-9a-hjkmnp-z]{7}$'),
  data jsonb not null check (octet_length(data::text) <= 225280),
  name text not null check (char_length(name) between 1 and 40),
  maker text not null default '' check (char_length(maker) <= 20),
  song_id text not null references public.dancingline_songs(id),
  key_hash text not null,
  version int not null default 1,
  opens int not null default 0,
  opened_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  official boolean not null default false,
  official_at timestamptz,
  reports int not null default 0 -- open ones, kept by a trigger
);

create index if not exists dancingline_levels_song on public.dancingline_levels (song_id);
create index if not exists dancingline_levels_opened on public.dancingline_levels (opened_at) where not official;
create index if not exists dancingline_levels_official on public.dancingline_levels (official_at) where official;
create index if not exists dancingline_levels_created on public.dancingline_levels (created_at);

create table if not exists public.dancingline_reports (
  id bigserial primary key,
  level_id text not null references public.dancingline_levels(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 20),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create index if not exists dancingline_reports_level on public.dancingline_reports (level_id);

create or replace function public.dancingline_count_reports()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_level text := case when tg_op = 'DELETE' then old.level_id else new.level_id end;
begin
  -- One at a time for a level, so two reports at once are both counted.
  perform 1 from public.dancingline_levels where id = v_level for no key update;
  update public.dancingline_levels
  set reports = (select count(*) from public.dancingline_reports r where r.level_id = v_level and r.closed_at is null)
  where id = v_level;
  return null;
end;
$$;

drop trigger if exists dancingline_reports_count on public.dancingline_reports;
create trigger dancingline_reports_count
after insert or update or delete on public.dancingline_reports
for each row execute function public.dancingline_count_reports();

-- The level for someone who opens its link. Counts the opening.
create or replace function public.dancingline_open_level(p_id text)
returns setof public.dancingline_levels
language sql
volatile
set search_path = ''
as $$
  update public.dancingline_levels
  set opens = opens + 1,
      opened_at = case when opened_at < now() - interval '1 hour' then now() else opened_at end
  where id = p_id
  returning *;
$$;

-- Deletes levels nobody opened for 90 days, never official ones. Returns the songs that nothing
-- uses and that are over a day old, for the API to delete with their files.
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
    and not exists (select 1 from public.dancingline_levels l where l.song_id = s.id)
  order by s.created_at
  limit 20;
$$;

-- Service role only. Supabase grants new objects to anon and authenticated by default.
alter table public.dancingline_songs enable row level security;
alter table public.dancingline_levels enable row level security;
alter table public.dancingline_reports enable row level security;

revoke all on table
  public.dancingline_songs, public.dancingline_levels, public.dancingline_reports
from public, anon, authenticated;
revoke all on sequence public.dancingline_reports_id_seq from public, anon, authenticated;
revoke all on function
  public.dancingline_count_reports(), public.dancingline_open_level(text), public.dancingline_tidy_levels()
from public, anon, authenticated;

grant select, insert, update, delete on table
  public.dancingline_songs, public.dancingline_levels, public.dancingline_reports
to service_role;
grant usage, select on sequence public.dancingline_reports_id_seq to service_role;
grant execute on function
  public.dancingline_count_reports(), public.dancingline_open_level(text), public.dancingline_tidy_levels()
to service_role;
