\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values
  ('b0000000-0000-4000-8000-000000000001', 'migration-replay@example.test');
insert into public.entries (id, user_id, day, title, body) values
  ('b0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '2026-12-04', 'Existing entry', 'Keep this');
insert into public.account_records (user_id, record_key, payload, updated_at) values
  ('b0000000-0000-4000-8000-000000000001', 'day:2026-12-04', '{"steps":900,"done":["read"]}', now());

insert into public.account_records (user_id, record_key, payload, updated_at) values
  ('b0000000-0000-4000-8000-000000000001', 'setting:habits', '[{"id":"read","label":"Reading"}]', now());
