begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001','sync-a@example.test'),
  ('a0000000-0000-4000-8000-000000000002','sync-b@example.test');
select ok(not (select public from storage.buckets where id = 'entry-images'), 'Journal bucket is private');
select ok(not has_function_privilege('anon', 'merge_account_record(text,jsonb,timestamptz)', 'EXECUTE'), 'Anonymous cannot sync');
set local role authenticated;
set local "request.jwt.claim.sub" = 'a0000000-0000-4000-8000-000000000001';
select is((merge_account_record('day:2026-12-04', '{"mood":1}', '2026-12-04 10:00Z')).payload, '{"mood":1}'::jsonb, 'Owner can insert');
select is((merge_account_record('day:2026-12-04', '{"mood":2}', '2026-12-04 09:00Z')).payload, '{"mood":1}'::jsonb, 'Older updates lose');
select ok((merge_account_record('day:2026-12-04', null, '2026-12-04 11:00Z')).payload is null, 'Newer tombstone wins');
set local "request.jwt.claim.sub" = 'a0000000-0000-4000-8000-000000000002';
select is((select count(*)::integer from account_records), 0, 'Other user cannot read');
select throws_ok($$insert into account_records values ('a0000000-0000-4000-8000-000000000001', 'forged', null, now())$$, '42501', null, 'Other user cannot insert for the owner');
select * from finish();
rollback;
