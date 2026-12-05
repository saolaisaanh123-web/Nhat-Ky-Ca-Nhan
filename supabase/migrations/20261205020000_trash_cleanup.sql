create table if not exists public.purged_entries (
  entry_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade
);
create table if not exists public.entry_image_cleanup (
  path text primary key,
  queued_at timestamptz not null default now()
);
alter table public.purged_entries enable row level security;
alter table public.entry_image_cleanup enable row level security;
revoke all on public.purged_entries, public.entry_image_cleanup from public, anon, authenticated;
grant select on public.purged_entries to authenticated;
grant select, delete on public.entry_image_cleanup to service_role;
drop policy if exists read_own_purged_entries on public.purged_entries;
create policy read_own_purged_entries on public.purged_entries for select to authenticated
  using ((select auth.uid()) = user_id);
create index if not exists entries_trash_due on public.entries(deleted_at) where deleted_at is not null;
create index if not exists entries_image_ref on public.entries(image) where image is not null;

create or replace function public.reject_purged_entry()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select from public.purged_entries where entry_id = new.id) then
    raise exception 'Entry was permanently deleted' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke all on function public.reject_purged_entry() from public, anon, authenticated;
drop trigger if exists reject_purged_entry on public.entries;
create trigger reject_purged_entry before insert on public.entries for each row execute function public.reject_purged_entry();

create or replace function public.clear_purged_draft()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.record_key like 'draft:%' and new.payload is not null and exists (
    select from public.purged_entries
    where user_id = new.user_id and entry_id::text = substr(new.record_key, 7)
  ) then
    new.payload := null;
  end if;
  return new;
end;
$$;
revoke all on function public.clear_purged_draft() from public, anon, authenticated;
drop trigger if exists clear_purged_draft on public.account_records;
create trigger clear_purged_draft before insert or update on public.account_records
for each row execute function public.clear_purged_draft();

create or replace function public.queue_entry_purge(target uuid, owner_id uuid, expected timestamptz, expired_only boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare item public.entries;
begin
  select * into item from public.entries where id = target and deleted_at is not null
    and (owner_id is null or user_id = owner_id)
    and (expected is null or updated_at = expected)
    and (not expired_only or deleted_at <= now() - interval '30 days')
    for update;
  if not found then return false; end if;

  insert into public.purged_entries values (item.id, item.user_id) on conflict do nothing;
  insert into public.entry_image_cleanup(path)
    select name from storage.objects where bucket_id = 'entry-images'
      and ((name like item.user_id::text || '/' || item.id::text || '/%') or name = item.image)
    on conflict do nothing;
  update public.account_records set payload = null, updated_at = greatest(clock_timestamp(), updated_at + interval '1 millisecond')
    where user_id = item.user_id and record_key = 'draft:' || item.id::text and payload is not null;
  delete from public.entries where id = item.id;
  return true;
end;
$$;
revoke all on function public.queue_entry_purge(uuid, uuid, timestamptz, boolean) from public, anon, authenticated;

create or replace function public.purge_trashed_entry(target uuid, expected timestamptz)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or expected is null then return false; end if;
  if exists (select from public.purged_entries where entry_id = target and user_id = auth.uid()) then return true; end if;
  return public.queue_entry_purge(target, auth.uid(), expected, false);
end;
$$;
revoke all on function public.purge_trashed_entry(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.purge_trashed_entry(uuid, timestamptz) to authenticated;

create or replace function public.purge_expired_entries()
returns integer language plpgsql security definer set search_path = ''
as $$
declare target uuid;
declare total integer := 0;
begin
  for target in select id from public.entries where deleted_at <= now() - interval '30 days'
    order by deleted_at limit 100 for update skip locked
  loop
    if public.queue_entry_purge(target, null, null, true) then total := total + 1; end if;
  end loop;
  return total;
end;
$$;
revoke all on function public.purge_expired_entries() from public, anon, authenticated;
grant execute on function public.purge_expired_entries() to service_role;

create or replace function public.removable_entry_images()
returns table(path text) language sql security definer set search_path = ''
as $$
  select q.path from public.entry_image_cleanup q
  where not exists (select from public.entries where image = q.path)
    and not exists (select from public.account_records where record_key like 'draft:%' and payload->>'image' = q.path)
  order by q.queued_at, q.path limit 100
$$;
revoke all on function public.removable_entry_images() from public, anon, authenticated;
grant execute on function public.removable_entry_images() to service_role;
