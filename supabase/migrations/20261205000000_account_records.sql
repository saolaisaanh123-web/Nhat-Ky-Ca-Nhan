-- Account-scoped snapshots. A null payload is a deletion marker.
create table if not exists public.account_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_key text not null check (char_length(record_key) between 1 and 180),
  payload jsonb,
  updated_at timestamptz not null,
  primary key (user_id, record_key),
  check (pg_column_size(payload) <= 16777216)
);

alter table public.account_records enable row level security;
revoke all on public.account_records from anon, authenticated;
grant select, insert, update on public.account_records to authenticated;
drop policy if exists account_records_owner on public.account_records;
create policy account_records_owner on public.account_records for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.merge_account_record(key text, value jsonb, stamp timestamptz)
returns public.account_records
language plpgsql security invoker set search_path = ''
as $$
declare
  account uuid := auth.uid();
  result public.account_records;
begin
  if account is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  insert into public.account_records as stored (user_id, record_key, payload, updated_at)
  values (account, key, value, stamp)
  on conflict (user_id, record_key) do update
    set payload = excluded.payload, updated_at = excluded.updated_at
    where excluded.updated_at > stored.updated_at
  returning * into result;
  if not found then
    select * into strict result from public.account_records
    where user_id = account and record_key = key;
  end if;
  return result;
end;
$$;
revoke all on function public.merge_account_record(text, jsonb, timestamptz) from public, anon;
grant execute on function public.merge_account_record(text, jsonb, timestamptz) to authenticated;
