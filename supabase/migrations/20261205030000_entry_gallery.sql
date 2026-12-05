alter table public.entries add column if not exists extra_images text[];

alter table public.entries drop constraint if exists entries_gallery_owned;
alter table public.entries add constraint entries_gallery_owned check (
  extra_images is null or (
    cardinality(extra_images) <= 5
    and (cardinality(extra_images) = 0 or array_ndims(extra_images) = 1)
    and array_position(extra_images, null) is null
    and array_to_string(extra_images, E'\n') ~ ('^(' || user_id::text || '/[A-Za-z0-9/_-]+(\.[A-Za-z0-9]+)?(\n|$))*$')
  )
);

create index if not exists entries_gallery_ref on public.entries using gin (extra_images);

-- Existing installations keep their primary image and only add the optional gallery.
create or replace function public.queue_deleted_gallery()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.entry_image_cleanup(path)
    select unnest(old.extra_images)
    on conflict do nothing;
  return old;
end;
$$;
revoke all on function public.queue_deleted_gallery() from public, anon, authenticated;
drop trigger if exists queue_deleted_gallery on public.entries;
create trigger queue_deleted_gallery after delete on public.entries
for each row execute function public.queue_deleted_gallery();

create or replace function public.removable_entry_images()
returns table(path text) language sql security definer set search_path = ''
as $$
  select q.path from public.entry_image_cleanup q
  where not exists (select from public.entries
    where image = q.path or extra_images @> array[q.path])
    and not exists (select from public.account_records
      where record_key like 'draft:%'
        and (payload->>'image' = q.path or (payload->'extra_images') ? q.path))
  order by q.queued_at, q.path limit 100
$$;
revoke all on function public.removable_entry_images() from public, anon, authenticated;
grant execute on function public.removable_entry_images() to service_role;
