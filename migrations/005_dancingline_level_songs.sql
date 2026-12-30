-- Dancing Line: shared levels that play a built-in level's song.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 004 first.
--
-- A level made from a built-in one names that level in data.song.base and has no uploaded song.

alter table public.dancingline_levels alter column song_id drop not null;

alter table public.dancingline_levels drop constraint if exists dancingline_levels_has_song;
alter table public.dancingline_levels add constraint dancingline_levels_has_song
  check (song_id is not null or coalesce(data #>> '{song,base}', '') <> '');
