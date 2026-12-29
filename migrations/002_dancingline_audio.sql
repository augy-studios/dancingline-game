-- Dancing Line sound files, in the shared uwuapps Supabase project.
-- Paste into the Supabase SQL editor and run. Safe to run again.
--
-- A private bucket for the songs and sound effects. Browsers can't read it:
-- main-site/api/audio.js sends the files it knows by name.
-- The limit is just under what one Vercel function reply can carry.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dancingline-audio', 'dancingline-audio', false, 4194304, array['audio/mpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
