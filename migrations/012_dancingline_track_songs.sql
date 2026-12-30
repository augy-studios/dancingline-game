-- Dancing Line: shared levels that play a track of the site no built-in level uses.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 005 first.
--
-- Such a level names its track in data.song.track and has no uploaded song.

alter table public.dancingline_levels drop constraint if exists dancingline_levels_has_song;
alter table public.dancingline_levels add constraint dancingline_levels_has_song
  check (song_id is not null or coalesce(data #>> '{song,base}', data #>> '{song,track}', '') <> '');
