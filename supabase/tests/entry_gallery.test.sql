begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(6);
insert into auth.users (id, email) values
  ('e0000000-0000-4000-8000-000000000001', 'gallery-owner@example.test'),
  ('e0000000-0000-4000-8000-000000000002', 'gallery-other@example.test');
set local role authenticated;
set local "request.jwt.claim.sub" = 'e0000000-0000-4000-8000-000000000001';
select lives_ok($$insert into entries (id, user_id, day, extra_images, deleted_at, updated_at) values
  ('e1000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000001','2026-12-01',
   array['e0000000-0000-4000-8000-000000000001/unused.jpg','e0000000-0000-4000-8000-000000000001/shared.jpg'],now(),'2026-12-05')$$, 'owner can store gallery');
select throws_ok($$update entries set extra_images = array['e0000000-0000-4000-8000-000000000002/foreign.jpg']
  where id = 'e1000000-0000-4000-8000-000000000001'$$, '23514', null, 'gallery cannot reference another account');
select throws_ok($$update entries set extra_images = array_fill('e0000000-0000-4000-8000-000000000001/img.jpg'::text, array[6])
  where id = 'e1000000-0000-4000-8000-000000000001'$$, '23514', null, 'gallery size limited');
insert into entries (user_id, day, extra_images) values
  ('e0000000-0000-4000-8000-000000000001','2026-12-01',array['e0000000-0000-4000-8000-000000000001/shared.jpg']);
select is(purge_trashed_entry('e1000000-0000-4000-8000-000000000001','2026-12-05'), true, 'owner can purge gallery entry');
reset role;
set local role service_role;
select is((select count(*)::integer from entry_image_cleanup), 2, 'gallery images queued');
select is((select path from removable_entry_images()), 'e0000000-0000-4000-8000-000000000001/unused.jpg', 'shared gallery image retained');
select * from finish();
rollback;
