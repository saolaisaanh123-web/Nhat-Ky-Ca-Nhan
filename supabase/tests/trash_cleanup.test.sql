begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(13);
insert into auth.users (id, email) values
  ('d0000000-0000-4000-8000-000000000001', 'trash-owner@example.test'),
  ('d0000000-0000-4000-8000-000000000002', 'trash-other@example.test');
insert into public.entries (id,user_id,day,deleted_at,updated_at,image) values
  ('d1000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','2026-12-05',now(),'2026-12-05','d0000000-0000-4000-8000-000000000001/d1000000-0000-4000-8000-000000000001/current'),
  ('d1000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000001','2026-12-05',now() - interval '31 days','2026-12-05',null),
  ('d1000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000001','2026-12-05',null,'2026-12-05','d0000000-0000-4000-8000-000000000001/d1000000-0000-4000-8000-000000000001/shared');
insert into storage.objects (bucket_id,name) values
  ('entry-images','d0000000-0000-4000-8000-000000000001/d1000000-0000-4000-8000-000000000001/current'),
  ('entry-images','d0000000-0000-4000-8000-000000000001/d1000000-0000-4000-8000-000000000001/shared');
insert into public.account_records values
  ('d0000000-0000-4000-8000-000000000001','draft:d1000000-0000-4000-8000-000000000001','{"title":"private draft"}',now());
select ok(not has_function_privilege('anon','purge_trashed_entry(uuid,timestamptz)','EXECUTE'),'anonymous cannot purge');
select ok(not has_function_privilege('authenticated','purge_expired_entries()','EXECUTE'),'batch restricted to service');
set local role authenticated;
set local "request.jwt.claim.sub" = 'd0000000-0000-4000-8000-000000000002';
select is(purge_trashed_entry('d1000000-0000-4000-8000-000000000001','2026-12-05'),false,'cannot purge another account');
set local "request.jwt.claim.sub" = 'd0000000-0000-4000-8000-000000000001';
select is(purge_trashed_entry('d1000000-0000-4000-8000-000000000001','2026-12-04'),false,'stale request cannot purge');
select is(purge_trashed_entry('d1000000-0000-4000-8000-000000000003','2026-12-05'),false,'active entry cannot be purged');
select is(purge_trashed_entry('d1000000-0000-4000-8000-000000000001','2026-12-05'),true,'owner can purge');
select is(purge_trashed_entry('d1000000-0000-4000-8000-000000000001','2026-12-05'),true,'request can be retried');
select is((select payload from account_records where record_key like 'draft:%'),null::jsonb,'associated draft cleared');
select throws_ok($$insert into entries (id,user_id,day) values ('d1000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','2026-12-05')$$,'23505',null,'old client cannot resurrect purged entry');
reset role;
set local role service_role;
select is(purge_expired_entries(),1,'expiration purges a 31-day-old entry');
select is(purge_expired_entries(),0,'expiration is idempotent');
select is((select count(*)::integer from removable_entry_images()),1,'shared image retained, unused image queued');
select is((select count(*)::integer from entries where id = 'd1000000-0000-4000-8000-000000000003'),1,'keeps active entry');
select * from finish();
rollback;
