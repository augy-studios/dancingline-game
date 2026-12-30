-- Dancing Line: publishing. A maker can send a shared level in, and it is on the site for everyone
-- (`official`) once an admin approves it.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 004 to 007 first.

alter table public.dancingline_levels add column if not exists review text
  check (review in ('waiting', 'declined')); -- empty while private, and again once approved
alter table public.dancingline_levels add column if not exists review_at timestamptz; -- when it was sent in or declined
alter table public.dancingline_levels add column if not exists review_note text not null default ''
  check (char_length(review_note) <= 300); -- why it was declined, for the maker

create index if not exists dancingline_levels_review on public.dancingline_levels (review_at) where review = 'waiting';

-- As before, but levels waiting for an admin stay.
create or replace function public.dancingline_tidy_levels()
returns table (song_id text)
language sql
volatile
set search_path = ''
as $$
  delete from public.dancingline_levels
  where not official and review is distinct from 'waiting' and opened_at < now() - interval '90 days';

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
revoke all on function public.dancingline_tidy_levels() from public, anon, authenticated;
grant execute on function public.dancingline_tidy_levels() to service_role;
