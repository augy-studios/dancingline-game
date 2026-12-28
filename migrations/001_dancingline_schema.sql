-- Dancing Line leaderboard, in the shared uwuapps Supabase project.
-- Paste into the Supabase SQL editor and run. Safe to run again.
--
-- Only the Vercel functions touch these objects, with the service role key.
-- RLS is on with no policies, and anon and authenticated have no grants.

-- One row per run that beat the name's best on that level.
create table if not exists public.dancingline_runs (
  id bigserial primary key,
  name text not null check (char_length(name) between 1 and 20),
  level text not null check (char_length(level) between 1 and 64),
  points int not null check (points > 0),
  progress smallint not null check (progress between 0 and 100),
  gems smallint not null check (gems >= 0),
  lanterns smallint not null check (lanterns >= 0),
  revives smallint not null check (revives >= 0),
  run_hash text not null unique,
  report jsonb not null check (octet_length(report::text) <= 65536),  -- kept for rechecking
  -- Time of the insert itself, not of the start of the transaction.
  created_at timestamptz not null default clock_timestamp()
);

create index if not exists dancingline_runs_name_level
  on public.dancingline_runs (lower(name), level, points desc, created_at, id);

-- Each name's best run on each level. The earlier of two equal runs wins.
create or replace view public.dancingline_level_best
with (security_invoker = true) as
select distinct on (lower(name), level)
  lower(name) as name_key, name, level, points, created_at, id
from public.dancingline_runs
order by lower(name), level, points desc, created_at, id;

-- Each name's single best run. Board order: points desc, created_at, id.
create or replace view public.dancingline_leaderboard_best
with (security_invoker = true) as
select distinct on (name_key)
  name_key, name, level, points, created_at, id
from public.dancingline_level_best
order by name_key, points desc, created_at, id;

-- Each name's level bests added up. Board order: total desc, last_at, last_id.
-- The casing shown is that of the latest counted run.
create or replace view public.dancingline_leaderboard_total
with (security_invoker = true) as
select
  name_key,
  (array_agg(name order by created_at desc, id desc))[1] as name,
  sum(points)::bigint as total,
  count(*)::int as levels,
  max(created_at) as last_at,
  max(id) as last_id
from public.dancingline_level_best
group by name_key;

-- Records a run the API has already replayed and scored.
-- status is 'ok' or 'already_submitted' (the run belongs to another name).
create or replace function public.dancingline_submit(
  p_name text,
  p_level text,
  p_points int,
  p_progress int,
  p_gems int,
  p_lanterns int,
  p_revives int,
  p_run_hash text,
  p_report jsonb
)
returns table (status text, improved boolean, best_score int, rank bigint, total bigint, levels int, total_rank bigint)
language plpgsql
volatile
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_key text := lower(p_name);
  v_owner text;
  v_improved boolean := false;
  v_best public.dancingline_leaderboard_best%rowtype;
  v_total public.dancingline_leaderboard_total%rowtype;
begin
  -- One submission per name at a time.
  perform pg_advisory_xact_lock(hashtext('dancingline_submit:' || v_key));

  select lower(r.name) into v_owner
  from public.dancingline_runs r
  where r.run_hash = p_run_hash;

  if v_owner is not null and v_owner <> v_key then
    return query select 'already_submitted'::text, false, null::int, null::bigint, null::bigint, null::int, null::bigint;
    return;
  end if;

  -- A known hash under the same name is a retry: report ranks, add nothing.
  if v_owner is null and not exists (
    select 1 from public.dancingline_runs r
    where lower(r.name) = v_key and r.level = p_level and r.points >= p_points
  ) then
    begin
      insert into public.dancingline_runs
        (name, level, points, progress, gems, lanterns, revives, run_hash, report)
      values
        (p_name, p_level, p_points, p_progress, p_gems, p_lanterns, p_revives, p_run_hash, p_report);
      v_improved := true;
    exception when unique_violation then
      -- Another name sent the same run at the same moment.
      return query select 'already_submitted'::text, false, null::int, null::bigint, null::bigint, null::int, null::bigint;
      return;
    end;
  end if;

  select * into v_best from public.dancingline_leaderboard_best b where b.name_key = v_key;
  select * into v_total from public.dancingline_leaderboard_total t where t.name_key = v_key;

  return query
  select
    'ok'::text,
    v_improved,
    v_best.points,
    (
      select count(*) + 1
      from public.dancingline_leaderboard_best b
      where (-b.points, b.created_at, b.id) < (-v_best.points, v_best.created_at, v_best.id)
    ),
    v_total.total,
    v_total.levels,
    (
      select count(*) + 1
      from public.dancingline_leaderboard_total t
      where (-t.total, t.last_at, t.last_id) < (-v_total.total, v_total.last_at, v_total.last_id)
    );
end;
$$;

-- Service role only. Supabase grants new objects to anon and authenticated by default.
alter table public.dancingline_runs enable row level security;

revoke all on table
  public.dancingline_runs,
  public.dancingline_level_best,
  public.dancingline_leaderboard_best,
  public.dancingline_leaderboard_total
from public, anon, authenticated;
revoke all on sequence public.dancingline_runs_id_seq from public, anon, authenticated;
revoke all on function public.dancingline_submit(text, text, int, int, int, int, int, text, jsonb)
from public, anon, authenticated;

grant select, insert, update, delete on table public.dancingline_runs to service_role;
grant select on table
  public.dancingline_level_best,
  public.dancingline_leaderboard_best,
  public.dancingline_leaderboard_total
to service_role;
grant usage, select on sequence public.dancingline_runs_id_seq to service_role;
grant execute on function public.dancingline_submit(text, text, int, int, int, int, int, text, jsonb)
to service_role;
