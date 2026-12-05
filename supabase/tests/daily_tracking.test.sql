begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);
insert into auth.users (id, email) values
  ('c0000000-0000-4000-8000-000000000001', 'tracking-a@example.test'),
  ('c0000000-0000-4000-8000-000000000002', 'tracking-b@example.test');
select is((select public from storage.buckets where id = 'journal-stickers'), false, 'Sticker bucket is private');
set local role authenticated;
set local "request.jwt.claim.sub" = 'c0000000-0000-4000-8000-000000000001';
select lives_ok($$select merge_account_record('setting:habits', '[{"id":"read","label":"Đọc","created":"2026-12-01"}]', '2026-12-04 10:00Z')$$, 'Habit projects');
select lives_ok($$select merge_account_record('day:2026-12-04', '{"done":["read"],"steps":900,"water":2}', '2026-12-04 10:00Z')$$, 'Completion and legacy values project');
select is((select done from habit_logs where habit_id = 'read' and date = '2026-12-04'), true, 'Owner can read completion');
select is((select steps from legacy_activity), '900'::jsonb, 'Steps preserved separately');
select lives_ok($$select merge_account_record('setting:habits', '[{"id":"read","label":"Đọc sách","archived":"2026-12-05"}]', '2026-12-05 10:00Z')$$, 'Habit can be renamed and archived');
select is((select count(*)::integer from habit_logs where done), 1, 'Archiving preserves historical completion');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('journal-stickers', 'c0000000-0000-4000-8000-000000000002/test')$$, '42501', null, 'User cannot upload to another directory');
set local "request.jwt.claim.sub" = 'c0000000-0000-4000-8000-000000000002';
select is((select count(*)::integer from habit_logs), 0, 'Other user cannot read completion');
select * from finish();
rollback;
