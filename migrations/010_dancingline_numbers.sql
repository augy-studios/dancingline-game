-- Dancing Line: a short number for each account, shown before the username in a level.
-- Paste into the Supabase SQL editor and run. Safe to run again.
-- Needs 003 first.

-- Counts up as people sign up. A number is never used twice, so there can be gaps.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'dancingline_users' and column_name = 'number'
  ) then
    alter table public.dancingline_users add column number int;

    update public.dancingline_users u
    set number = n.number
    from (select id, row_number() over (order by created_at, id) as number from public.dancingline_users) n
    where n.id = u.id;

    alter table public.dancingline_users alter column number set not null;
    alter table public.dancingline_users alter column number add generated always as identity;
    perform setval(
      pg_get_serial_sequence('public.dancingline_users', 'number'),
      coalesce((select max(number) from public.dancingline_users), 0) + 1, false);
  end if;
end;
$$;

create unique index if not exists dancingline_users_number on public.dancingline_users (number);
