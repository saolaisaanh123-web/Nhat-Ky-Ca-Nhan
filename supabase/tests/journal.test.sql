begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(6);
insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', 'owner@example.test'),
  ('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb', 'other@example.test');
insert into public.entries (id, user_id, day, title) values
  ('cccccccc-cccc-4ccc-accc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', current_date, 'Hư cấu');
set local role authenticated;
set local "request.jwt.claim.sub" = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
select is((select count(*) from public.entries), 0::bigint, 'Other user cannot read entries');
with changed as (update public.entries set title = 'Changed' returning id) select is((select count(*) from changed), 0::bigint, 'Other user cannot update entries');
select throws_ok($$insert into public.entries (user_id, day) values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', current_date)$$, '42501', null, 'Other user cannot insert entries as the owner');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('entry-images', 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa/photo')$$, '42501', null, 'Other user cannot upload into the owner folder');
set local "request.jwt.claim.sub" = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
select is((select count(*) from public.entries), 1::bigint, 'Owner can read entries');
select lives_ok($$update public.entries set deleted_at = now() where id = 'cccccccc-cccc-4ccc-accc-cccccccccccc'$$, 'Owner can soft delete');
select * from finish();
rollback;
