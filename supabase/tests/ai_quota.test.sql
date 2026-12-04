begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);
insert into auth.users (id, email) values
  ('eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee', 'ai-test@example.test');
select ok(not has_function_privilege('anon', 'public.consume_archive_ai_quota()', 'EXECUTE'), 'Anonymous users cannot call the AI quota function');
set local role authenticated;
set local "request.jwt.claim.sub" = 'eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee';
select ok(consume_archive_ai_quota(), 'Authenticated user can reserve one request');
select is((select count(*) from generate_series(1, 19) where consume_archive_ai_quota()), 19::bigint, 'Allows the remainder of the daily quota');
select ok(not consume_archive_ai_quota(), 'Rejects the next request after the quota');
select * from finish();
rollback;
