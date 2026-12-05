alter table public.entries add column if not exists sticker_placements jsonb;
alter table public.entries drop constraint if exists entry_sticker_placements;
alter table public.entries add constraint entry_sticker_placements check (
  sticker_placements is null or case when jsonb_typeof(sticker_placements) = 'array'
    then jsonb_array_length(sticker_placements) <= 8 and pg_column_size(sticker_placements) <= 4194304 else false end
);

create table if not exists public.habits (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  icon text not null default '',
  created_at date,
  archived_at date,
  archived boolean generated always as (archived_at is not null) stored,
  primary key (user_id, id)
);
create table if not exists public.habit_logs (
  user_id uuid not null,
  habit_id text not null,
  date date not null,
  done boolean not null,
  primary key (user_id, habit_id, date),
  foreign key (user_id, habit_id) references public.habits(user_id, id) on delete cascade
);
create table if not exists public.legacy_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  steps jsonb,
  water jsonb,
  primary key (user_id, date)
);
do $$
declare table_name text;
begin
  foreach table_name in array array['habits','habit_logs','legacy_activity'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('drop policy if exists own_tracking on public.%I', table_name);
    execute format('create policy own_tracking on public.%I for select to authenticated using ((select auth.uid()) = user_id)', table_name);
  end loop;
end;
$$;

-- Project the winning account records atomically, including records from older clients.
create or replace function public.project_daily_tracking()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  tracked_day date;
  current_done jsonb;
  previous_done jsonb := '[]';
  habit_id_value text;
begin
  if new.record_key = 'setting:habits' and jsonb_typeof(new.payload) = 'array' then
    insert into public.habits (user_id, id, name, icon, created_at, archived_at)
    select distinct on (item->>'id') new.user_id, item->>'id', item->>'label', left(coalesce(item->>'icon', ''), 24),
      case when pg_input_is_valid(item->>'created', 'date') then (item->>'created')::date end,
      case when pg_input_is_valid(item->>'archived', 'date') then (item->>'archived')::date end
    from jsonb_array_elements(new.payload) as item
    where jsonb_typeof(item->'id') = 'string' and jsonb_typeof(item->'label') = 'string'
      and length(item->>'id') between 1 and 180
    on conflict (user_id, id) do update set name = excluded.name, icon = excluded.icon,
      created_at = coalesce(excluded.created_at, habits.created_at),
      archived_at = coalesce(excluded.archived_at, habits.archived_at);
  elsif new.record_key ~ '^day:[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    and pg_input_is_valid(substr(new.record_key, 5), 'date') then
    tracked_day := substr(new.record_key, 5)::date;
    if new.payload ? 'steps' or new.payload ? 'water' then
      insert into public.legacy_activity (user_id, date, steps, water)
      values (new.user_id, tracked_day, new.payload->'steps', new.payload->'water')
      on conflict (user_id, date) do update set
        steps = coalesce(excluded.steps, legacy_activity.steps), water = coalesce(excluded.water, legacy_activity.water);
    end if;
    current_done := case when jsonb_typeof(new.payload->'done') = 'array' then new.payload->'done' else '[]'::jsonb end;
    if tg_op = 'UPDATE' and jsonb_typeof(old.payload->'done') = 'array' then
      previous_done := old.payload->'done';
    end if;
    for habit_id_value in
      select distinct value from jsonb_array_elements_text(current_done || previous_done)
      where length(value) between 1 and 180
    loop
      insert into public.habits (user_id, id, name)
      values (new.user_id, habit_id_value, 'Thói quen cũ') on conflict do nothing;
      insert into public.habit_logs (user_id, habit_id, date, done)
      values (new.user_id, habit_id_value, tracked_day, current_done ? habit_id_value)
      on conflict (user_id, habit_id, date) do update set done = excluded.done;
    end loop;
  end if;
  return new;
end;
$$;
revoke all on function public.project_daily_tracking() from public, anon, authenticated;
drop trigger if exists project_daily_tracking on public.account_records;
create trigger project_daily_tracking after insert or update of payload on public.account_records
for each row execute function public.project_daily_tracking();

-- Replay the existing snapshots through the same projection without changing their timestamps.
update public.account_records set payload = payload where record_key = 'setting:habits';
update public.account_records set payload = payload where record_key like 'day:%';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal-stickers', 'journal-stickers', false, 2097152, array['image/webp','image/png','image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists own_journal_stickers on storage.objects;
create policy own_journal_stickers on storage.objects for all to authenticated
using (bucket_id = 'journal-stickers' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'journal-stickers' and (storage.foldername(name))[1] = (select auth.uid())::text);
