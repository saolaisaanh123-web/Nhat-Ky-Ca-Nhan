create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  title text not null default '' check (char_length(title) <= 150),
  body text not null default '' check (char_length(body) <= 50000),
  image text check (image is null or split_part(image, '/', 1) = user_id::text),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists entries_owner_day_idx on public.entries (user_id, day desc);

alter table public.entries enable row level security;
revoke all on public.entries from anon, authenticated;
grant select, insert, update on public.entries to authenticated;
drop policy if exists entries_read on public.entries;
create policy entries_read on public.entries for select to authenticated using (
  (select auth.uid()) = user_id and (deleted_at is null or deleted_at > now() - interval '30 days')
);
drop policy if exists entries_insert on public.entries;
create policy entries_insert on public.entries for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists entries_update on public.entries;
create policy entries_update on public.entries for update to authenticated
  using ((select auth.uid()) = user_id and (deleted_at is null or deleted_at > now() - interval '30 days'))
  with check ((select auth.uid()) = user_id and (deleted_at is null or deleted_at > now() - interval '30 days'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('entry-images', 'entry-images', false, 5242880, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists entry_images_read on storage.objects;
create policy entry_images_read on storage.objects for select to authenticated
  using (bucket_id = 'entry-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists entry_images_upload on storage.objects;
create policy entry_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'entry-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists entry_images_remove on storage.objects;
create policy entry_images_remove on storage.objects for delete to authenticated
  using (bucket_id = 'entry-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
