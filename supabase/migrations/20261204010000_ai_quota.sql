create schema if not exists archive_private;
revoke all on schema archive_private from public, anon, authenticated;

create table if not exists archive_private.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  calls integer not null default 0,
  primary key (user_id, day)
);

create or replace function public.consume_archive_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  utc_day date := (now() at time zone 'UTC')::date;
  used integer;
begin
  if caller is null then return false; end if;
  insert into archive_private.ai_usage as usage (user_id, day, calls)
  values (caller, utc_day, 1)
  on conflict (user_id, day)
  do update set calls = usage.calls + 1 where usage.calls < 20
  returning calls into used;
  return used is not null;
end;
$$;

revoke all on function public.consume_archive_ai_quota() from public, anon;
grant execute on function public.consume_archive_ai_quota() to authenticated;
