-- Dancing Line: bigger songs. Players may upload up to 5 MB, admins up to 10 MB on the admin page.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 002 and 004 first.

update storage.buckets set file_size_limit = 10485760 where id = 'dancingline-audio';

alter table public.dancingline_songs drop constraint if exists dancingline_songs_bytes_check;
alter table public.dancingline_songs add constraint dancingline_songs_bytes_check check (bytes between 1 and 5242880);
