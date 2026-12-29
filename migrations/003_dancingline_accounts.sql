-- Dancing Line accounts, in the shared uwuapps Supabase project.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 001 and 002 first.
--
-- Accounts are for the people who run the site. Playing needs none.
-- A new account waits until an admin approves it.

create table if not exists public.dancingline_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  password_hash text not null, -- scrypt, with its own salt
  is_approved boolean not null default false,
  is_admin boolean not null default false,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

-- The browser holds a random token. Only its SHA-256 is stored.
create table if not exists public.dancingline_sessions (
  token_hash text primary key,
  user_id uuid not null references public.dancingline_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists dancingline_sessions_user on public.dancingline_sessions (user_id);
create index if not exists dancingline_sessions_expires on public.dancingline_sessions (expires_at);

-- Counts tries, for example "login:<hashed address>".
create table if not exists public.dancingline_rate_limits (
  bucket text primary key,
  window_start timestamptz not null,
  hits int not null
);

-- True while the bucket is under its limit. Also clears out what has run out.
create or replace function public.dancingline_hit(p_bucket text, p_window_seconds int, p_max int)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_hits int;
begin
  delete from public.dancingline_rate_limits where window_start < now() - interval '1 day';
  delete from public.dancingline_sessions where expires_at < now();

  insert into public.dancingline_rate_limits as r (bucket, window_start, hits)
  values (p_bucket, now(), 1)
  on conflict (bucket) do update set
    window_start = case
      when r.window_start < now() - make_interval(secs => p_window_seconds) then now()
      else r.window_start end,
    hits = case
      when r.window_start < now() - make_interval(secs => p_window_seconds) then 1
      else r.hits + 1 end
  returning r.hits into v_hits;
  return v_hits <= p_max;
end;
$$;

-- Service role only. Supabase grants new objects to anon and authenticated by default.
alter table public.dancingline_users enable row level security;
alter table public.dancingline_sessions enable row level security;
alter table public.dancingline_rate_limits enable row level security;

revoke all on table
  public.dancingline_users, public.dancingline_sessions, public.dancingline_rate_limits
from public, anon, authenticated;
revoke all on function public.dancingline_hit(text, int, int) from public, anon, authenticated;

grant select, insert, update, delete on table
  public.dancingline_users, public.dancingline_sessions, public.dancingline_rate_limits
to service_role;
grant execute on function public.dancingline_hit(text, int, int) to service_role;

-- The first admin: create an account on the site, then set is_approved and is_admin
-- to true on its row in dancingline_users.
